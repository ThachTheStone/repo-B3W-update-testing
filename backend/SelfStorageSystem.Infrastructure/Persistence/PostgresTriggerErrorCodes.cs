namespace SelfStorageSystem.Infrastructure.Persistence;

/// <summary>
/// Custom SQLSTATE codes raised by database triggers. The GĐ3 PostgreSQL triggers MUST
/// <c>RAISE EXCEPTION ... USING ERRCODE = '&lt;code&gt;'</c> with these values. They replace the
/// old SQL Server <c>THROW 51003 / 51005 / 51022</c> error numbers.
/// </summary>
public static class PostgresTriggerErrorCodes
{
    /// <summary>Replaces SQL Server THROW 51003 (maps to Conflict).</summary>
    public const string Conflict003 = "SS003";

    /// <summary>Replaces SQL Server THROW 51005 (maps to Conflict).</summary>
    public const string Conflict005 = "SS005";

    /// <summary>Replaces SQL Server THROW 51022 (maps to InvalidRequest).</summary>
    public const string InvalidRequest022 = "SS022";

    /// <summary>Replaces SQL Server THROW 51006: unit_allocation overlaps on the same unit.</summary>
    public const string UnitAllocationOverlap006 = "SS006";

    /// <summary>Replaces SQL Server THROW 51007: unit_allocation overlaps on the same agreement.</summary>
    public const string AgreementAllocationOverlap007 = "SS007";
}
