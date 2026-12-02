using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Npgsql;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Domain.Exceptions;
using SelfStorageSystem.Infrastructure.Persistence;
using SelfStorageSystem.Infrastructure.Services;
using Testcontainers.PostgreSql;

namespace SelfStorageSystem.Tests.PostgresIntegration.Services;

/// <summary>
/// One disposable postgres:16 container for the service-level integration tests (separate from the
/// trigger-test container because services COMMIT their own transactions). EF migrations
/// (InitialPostgres + AddBusinessTriggers) are applied; DbSeeder is NOT run. Every test creates its own
/// uniquely-coded facility / unit type / units / customers, so committed rows never collide.
/// </summary>
public sealed class PostgresServiceFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:16")
        .WithDatabase("self_storage_services")
        .WithUsername("postgres")
        .WithPassword("postgres")
        .Build();

    public NpgsqlDataSource DataSource { get; private set; } = null!;

    public string ConnectionString { get; private set; } = string.Empty;

    public async Task InitializeAsync()
    {
        await _container.StartAsync();
        ConnectionString = new NpgsqlConnectionStringBuilder(_container.GetConnectionString())
        {
            // Concurrency tests open one connection per parallel service call (N = 5) plus seeding/asserts.
            MaxPoolSize = 50,
            IncludeErrorDetail = true,
        }.ConnectionString;

        await using (var db = CreateDbContext())
        {
            await db.Database.MigrateAsync();
        }

        DataSource = NpgsqlDataSource.Create(ConnectionString);
    }

    /// <summary>Same provider options as production (DependencyInjection.AddInfrastructure): Npgsql + SplitQuery.</summary>
    public SelfStorageDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseNpgsql(ConnectionString, npgsql =>
            {
                npgsql.MigrationsAssembly(typeof(SelfStorageDbContext).Assembly.FullName);
                npgsql.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery);
            })
            .Options;
        return new SelfStorageDbContext(options);
    }

    public async Task DisposeAsync()
    {
        if (DataSource is not null)
        {
            await DataSource.DisposeAsync();
        }

        await _container.DisposeAsync();
    }
}

[CollectionDefinition(Name)]
public sealed class PostgresServiceCollection : ICollectionFixture<PostgresServiceFixture>
{
    public const string Name = "PostgresServices";
}

/// <summary>A DbContext + the real service built on it; disposing disposes the context (and its connection).</summary>
public sealed class Scoped<TService> : IAsyncDisposable
{
    public Scoped(SelfStorageDbContext db, TService service, CapturingLogger log)
    {
        Db = db;
        Service = service;
        Log = log;
    }

    public SelfStorageDbContext Db { get; }

    public TService Service { get; }

    public CapturingLogger Log { get; }

    public ValueTask DisposeAsync() => Db.DisposeAsync();
}

/// <summary>Logger that records every entry so tests can assert e.g. that no sequence fallback was used.</summary>
public class CapturingLogger : ILogger
{
    public ConcurrentQueue<(LogLevel Level, string Message, Exception? Exception)> Entries { get; } = new();

    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

    public bool IsEnabled(LogLevel logLevel) => true;

    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
        Func<TState, Exception?, string> formatter)
        => Entries.Enqueue((logLevel, formatter(state, exception), exception));

    public IReadOnlyList<(LogLevel Level, string Message, Exception? Exception)> AtLeast(LogLevel level)
        => Entries.Where(e => e.Level >= level).ToList();
}

public sealed class CapturingLogger<T> : CapturingLogger, ILogger<T>;

/// <summary>Factory for real services on a fresh SelfStorageDbContext (UseNpgsql) per call.</summary>
public static class Svc
{
    public static Scoped<CustomerReservationService> Reservation(PostgresServiceFixture fx)
    {
        var db = fx.CreateDbContext();
        var log = new CapturingLogger<CustomerReservationService>();
        var svc = new CustomerReservationService(db, Options.Create(new ReservationSettings()), log);
        return new Scoped<CustomerReservationService>(db, svc, log);
    }

    public static Scoped<FacilityStaffService> Staff(PostgresServiceFixture fx)
    {
        var db = fx.CreateDbContext();
        return new Scoped<FacilityStaffService>(db, new FacilityStaffService(db), new CapturingLogger());
    }

    public static Scoped<CustomerRentalService> Rental(PostgresServiceFixture fx)
    {
        var db = fx.CreateDbContext();
        var log = new CapturingLogger<CustomerRentalService>();
        var svc = new CustomerRentalService(
            db,
            new MemoryCache(new MemoryCacheOptions()),
            Options.Create(new JwtSettings()),
            log,
            Options.Create(new RentalSettings()),
            Options.Create(new PaymentSettings()));
        return new Scoped<CustomerRentalService>(db, svc, log);
    }
}

/// <summary>Outcome of one service call inside a concurrent batch.</summary>
public sealed record Outcome<T>(int Index, T? Result, Exception? Error)
{
    public bool Ok => Error is null;

    /// <summary>Domain error code when the call failed with an IHasAppError exception, else null.</summary>
    public string? ErrorCode => (Error as IHasAppError)?.Error.Code;

    public override string ToString()
        => Ok ? $"#{Index}: OK" : $"#{Index}: {Error!.GetType().Name} [{ErrorCode ?? "no app error"}] {Error.Message}";
}

public static class Concurrently
{
    /// <summary>
    /// Runs <paramref name="count"/> calls truly in parallel: every call runs on its own thread-pool task
    /// with its own DbContext/connection (the delegate creates it), and all tasks wait on one gate that is
    /// opened only once every task has started, so the service calls overlap as much as possible.
    /// Exceptions are captured per call (never thrown) so the test can assert on each outcome.
    /// </summary>
    public static async Task<List<Outcome<T>>> RunAsync<T>(int count, Func<int, Task<T>> call)
    {
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        using var ready = new CountdownEvent(count);
        var tasks = Enumerable.Range(0, count).Select(i => Task.Run(async () =>
        {
            ready.Signal();
            await gate.Task;
            try
            {
                return new Outcome<T>(i, await call(i), null);
            }
            catch (Exception ex)
            {
                return new Outcome<T>(i, default, ex);
            }
        })).ToList();

        ready.Wait(TimeSpan.FromSeconds(30));
        gate.SetResult();
        var all = await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(90));
        return all.ToList();
    }
}
