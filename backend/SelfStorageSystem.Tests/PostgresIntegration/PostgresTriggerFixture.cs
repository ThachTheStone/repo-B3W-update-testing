using Microsoft.EntityFrameworkCore;
using Npgsql;
using SelfStorageSystem.Infrastructure.Persistence;
using Testcontainers.PostgreSql;

namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>
/// Starts ONE disposable postgres:16 container for the whole "PostgresTriggers" collection and
/// applies the EF Core migrations (InitialPostgres + any later migration, e.g. AddBusinessTriggers).
/// DbSeeder is intentionally NOT run: every test builds the rows it needs.
/// </summary>
public sealed class PostgresTriggerFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:16")
        .WithDatabase("self_storage_triggers")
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
            // Keep the pool small; the concurrency test needs two extra physical connections.
            MaxPoolSize = 20,
            IncludeErrorDetail = true,
        }.ConnectionString;

        var options = new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseNpgsql(ConnectionString, npgsql =>
                npgsql.MigrationsAssembly(typeof(SelfStorageDbContext).Assembly.FullName))
            .Options;

        await using (var db = new SelfStorageDbContext(options))
        {
            await db.Database.MigrateAsync();
        }

        DataSource = NpgsqlDataSource.Create(ConnectionString);

        // Optional: apply an extra SQL script after the migrations (e.g. a draft trigger script while
        // iterating, before it becomes an EF migration). Unset in CI.
        var extra = Environment.GetEnvironmentVariable("SS_PG_EXTRA_SQL_FILE");
        if (!string.IsNullOrWhiteSpace(extra))
        {
            await using var cmd = DataSource.CreateCommand(await File.ReadAllTextAsync(extra));
            await cmd.ExecuteNonQueryAsync();
        }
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
public sealed class PostgresTriggerCollection : ICollectionFixture<PostgresTriggerFixture>
{
    public const string Name = "PostgresTriggers";
}

/// <summary>
/// Isolation design: every test runs inside ONE transaction that is always rolled back in
/// DisposeAsync, and every row it creates uses unique codes (see <see cref="PgWorld"/>).
/// "SET CONSTRAINTS ALL IMMEDIATE" is issued first so that a converter which implements a rule as a
/// DEFERRABLE constraint trigger is still observed at statement time.
/// Expected rejections run inside a SAVEPOINT so the test can keep using the transaction afterwards.
/// Only the concurrency test commits data; it cleans up after itself.
/// Concrete classes must carry [Collection(PostgresTriggerCollection.Name)] and
/// [Trait("Category", "PostgresIntegration")] themselves.
/// </summary>
public abstract class PgTriggerTestBase : IAsyncLifetime
{
    protected PgTriggerTestBase(PostgresTriggerFixture fixture)
    {
        Fixture = fixture;
    }

    protected PostgresTriggerFixture Fixture { get; }

    protected PgTx Db { get; private set; } = null!;

    protected PgWorld W { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        Db = await PgTx.BeginAsync(Fixture.DataSource);
        W = new PgWorld(Db);
    }

    public async Task DisposeAsync()
    {
        if (Db is not null)
        {
            await Db.DisposeAsync();
        }
    }
}
