using Npgsql;

namespace SelfStorageSystem.Infrastructure.Persistence;

/// <summary>
/// Helpers for recognising PostgreSQL errors that signal a concurrency / overlap conflict
/// (as opposed to a genuine failure), so services can map them to domain errors.
/// </summary>
public static class PostgresConflict
{
    /// <summary>
    /// True when <paramref name="ex"/> or any inner exception is a <see cref="PostgresException"/>
    /// with a serialization failure, deadlock, exclusion violation, or allocation-overlap trigger code.
    /// </summary>
    public static bool IsConcurrencyConflict(Exception ex)
    {
        Exception? current = ex;
        while (current != null)
        {
            if (current is PostgresException pg && IsConflictSqlState(pg.SqlState))
                return true;
            current = current.InnerException;
        }
        return false;
    }

    private static bool IsConflictSqlState(string? sqlState) => sqlState is
        PostgresErrorCodes.SerializationFailure
        or PostgresErrorCodes.DeadlockDetected
        or PostgresErrorCodes.ExclusionViolation
        or PostgresTriggerErrorCodes.UnitAllocationOverlap006
        or PostgresTriggerErrorCodes.AgreementAllocationOverlap007;
}
