using System.Data;
using Npgsql;
using NpgsqlTypes;
using Xunit.Sdk;

namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>Typed SQL NULL for positional parameters (Npgsql cannot infer a type from DBNull).</summary>
public sealed record SqlNull(NpgsqlDbType Type)
{
    public static readonly SqlNull Bigint = new(NpgsqlDbType.Bigint);
    public static readonly SqlNull Date = new(NpgsqlDbType.Date);
    public static readonly SqlNull Timestamptz = new(NpgsqlDbType.TimestampTz);
    public static readonly SqlNull Numeric = new(NpgsqlDbType.Numeric);
    public static readonly SqlNull Text = new(NpgsqlDbType.Text);
}

/// <summary>
/// One connection + one transaction that is always rolled back. All SQL uses positional
/// parameters ($1, $2 ...).
/// </summary>
public sealed class PgTx : IAsyncDisposable
{
    private readonly NpgsqlConnection _conn;
    private readonly NpgsqlTransaction _tx;
    private int _savepoint;

    private PgTx(NpgsqlConnection conn, NpgsqlTransaction tx)
    {
        _conn = conn;
        _tx = tx;
    }

    public static async Task<PgTx> BeginAsync(NpgsqlDataSource dataSource)
    {
        var conn = await dataSource.OpenConnectionAsync();
        var tx = await conn.BeginTransactionAsync(IsolationLevel.ReadCommitted);
        var pg = new PgTx(conn, tx);
        await pg.ExecAsync("SET CONSTRAINTS ALL IMMEDIATE");
        return pg;
    }

    public static NpgsqlCommand BuildCommand(NpgsqlConnection conn, NpgsqlTransaction? tx, string sql, object?[] args)
    {
        var cmd = new NpgsqlCommand(sql, conn, tx);
        foreach (var arg in args)
        {
            cmd.Parameters.Add(ToParameter(arg));
        }

        return cmd;
    }

    private static NpgsqlParameter ToParameter(object? arg) => arg switch
    {
        null => throw new ArgumentException("Use SqlNull.<Type> for NULL parameters."),
        SqlNull n => new NpgsqlParameter { NpgsqlDbType = n.Type, Value = DBNull.Value },
        DateTimeOffset dto => new NpgsqlParameter { NpgsqlDbType = NpgsqlDbType.TimestampTz, Value = dto.ToUniversalTime() },
        string s => new NpgsqlParameter { NpgsqlDbType = NpgsqlDbType.Text, Value = s },
        _ => new NpgsqlParameter { Value = arg },
    };

    public async Task<int> ExecAsync(string sql, params object?[] args)
    {
        await using var cmd = BuildCommand(_conn, _tx, sql, args);
        return await cmd.ExecuteNonQueryAsync();
    }

    public async Task<T> ScalarAsync<T>(string sql, params object?[] args)
    {
        await using var cmd = BuildCommand(_conn, _tx, sql, args);
        var value = await cmd.ExecuteScalarAsync();
        if (value is null || value is DBNull)
        {
            return default!;
        }

        return (T)Convert.ChangeType(value, Nullable.GetUnderlyingType(typeof(T)) ?? typeof(T));
    }

    /// <summary>INSERT ... RETURNING id helper.</summary>
    public Task<long> InsertIdAsync(string sql, params object?[] args) => ScalarAsync<long>(sql, args);

    public async Task<List<object?[]>> RowsAsync(string sql, params object?[] args)
    {
        await using var cmd = BuildCommand(_conn, _tx, sql, args);
        await using var reader = await cmd.ExecuteReaderAsync();
        var rows = new List<object?[]>();
        while (await reader.ReadAsync())
        {
            var row = new object?[reader.FieldCount];
            for (var i = 0; i < reader.FieldCount; i++)
            {
                row[i] = reader.IsDBNull(i) ? null : reader.GetValue(i);
            }

            rows.Add(row);
        }

        return rows;
    }

    /// <summary>Runs the statement inside a savepoint. Returns the PostgresException or null when it succeeded.</summary>
    public async Task<PostgresException?> TryExecAsync(string sql, params object?[] args)
    {
        var name = "sp_" + (++_savepoint);
        await _tx.SaveAsync(name);
        try
        {
            await using var cmd = BuildCommand(_conn, _tx, sql, args);
            await cmd.ExecuteNonQueryAsync();
            await _tx.ReleaseAsync(name);
            return null;
        }
        catch (PostgresException ex)
        {
            await _tx.RollbackAsync(name);
            return ex;
        }
    }

    /// <summary>The statement must succeed (proves the trigger does not over-block).</summary>
    public async Task ExpectOkAsync(string sql, params object?[] args)
    {
        var ex = await TryExecAsync(sql, args);
        if (ex is not null)
        {
            throw new XunitException(
                $"Expected the statement to SUCCEED but it was rejected with SQLSTATE {ex.SqlState}: {ex.MessageText}\nSQL: {sql}");
        }
    }

    /// <summary>The statement must be rejected with exactly <paramref name="sqlState"/>.</summary>
    public async Task ExpectRejectedAsync(string sqlState, string sql, params object?[] args)
    {
        var ex = await TryExecAsync(sql, args);
        PgAssert.Rejected(ex, sqlState, sql);
    }

    /// <summary>Overlap rejection: the trigger code OR 23P01 (exclusion_violation) is accepted.</summary>
    public async Task ExpectOverlapRejectedAsync(string sqlState, string sql, params object?[] args)
    {
        var ex = await TryExecAsync(sql, args);
        PgAssert.RejectedOverlap(ex, sqlState, sql);
    }

    /// <summary>Only for setup that must be visible to other connections (concurrency test).</summary>
    public Task CommitAsync() => _tx.CommitAsync();

    public async ValueTask DisposeAsync()
    {
        try
        {
            await _tx.RollbackAsync();
        }
        catch
        {
            // connection may already be broken; nothing to keep anyway
        }

        await _tx.DisposeAsync();
        await _conn.DisposeAsync();
    }
}

public static class PgAssert
{
    /// <summary>Exclusion-constraint violation, accepted for *_no_overlap rules.</summary>
    public const string ExclusionViolation = "23P01";

    public static void Rejected(PostgresException? ex, string sqlState, string? sql = null)
    {
        if (ex is null)
        {
            throw new XunitException(
                $"Expected rejection with SQLSTATE {sqlState} but the statement SUCCEEDED (rule not enforced).\nSQL: {sql}");
        }

        if (ex.SqlState != sqlState)
        {
            throw new XunitException(
                $"Expected SQLSTATE {sqlState} but got {ex.SqlState}: {ex.MessageText}\nSQL: {sql}");
        }
    }

    /// <summary>Equality assertion for values computed by a trigger (totals, statuses, history rows).</summary>
    public static void Computed<T>(T expected, T actual, string what)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
        {
            throw new XunitException($"RULE: {what}: expected <{expected}> but was <{actual}> (trigger-computed value not maintained).");
        }
    }

    /// <summary>AssertRejectedOverlap: accepts 'SSxyz' from the trigger or 23P01 from an exclusion constraint.</summary>
    public static void RejectedOverlap(PostgresException? ex, string sqlState, string? sql = null)
    {
        if (ex is null)
        {
            throw new XunitException(
                $"Expected overlap rejection ({sqlState} or {ExclusionViolation}) but the statement SUCCEEDED (rule not enforced).\nSQL: {sql}");
        }

        if (ex.SqlState != sqlState && ex.SqlState != ExclusionViolation)
        {
            throw new XunitException(
                $"Expected SQLSTATE {sqlState} or {ExclusionViolation} but got {ex.SqlState}: {ex.MessageText}\nSQL: {sql}");
        }
    }
}
