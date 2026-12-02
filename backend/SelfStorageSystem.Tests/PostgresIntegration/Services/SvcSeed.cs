using Npgsql;

namespace SelfStorageSystem.Tests.PostgresIntegration.Services;

/// <summary>A facility + unit type + open-ended facility rate + listed units, all uniquely coded and COMMITTED.</summary>
public sealed record Site(long FacilityId, long UnitTypeId, long RateId, long[] UnitIds);

/// <summary>
/// Committed seeding for the service tests. Reuses <see cref="PgWorld"/> row builders on a <see cref="PgTx"/>
/// that is explicitly committed (its DisposeAsync rollback then becomes a harmless no-op).
/// </summary>
public static class SvcSeed
{
    public const decimal Monthly = PgWorld.StdMonthly;   // 1,000,000
    public const decimal Deposit = PgWorld.StdDeposit;   //   500,000
    public const decimal Fee = PgWorld.StdBookingFee;    //   100,000

    /// <summary>Start date safely in the future for every timezone (PricingEngine rejects past dates).</summary>
    public static DateOnly FutureStart => DateOnly.FromDateTime(DateTime.UtcNow).AddDays(10);

    /// <summary>"Today" as the rental service computes it (Asia/Ho_Chi_Minh, UTC+7).</summary>
    public static DateOnly VnToday => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));

    public static async Task<Site> SiteAsync(PostgresServiceFixture fx, int units, decimal? vatPercent = null)
    {
        await using var tx = await PgTx.BeginAsync(fx.DataSource);
        var w = new PgWorld(tx);
        var f = await w.FacilityAsync();
        var ut = await w.PricedUnitTypeAsync();
        var rate = await w.RateAsync(f, ut, PgWorld.Epoch, null);
        var ids = new long[units];
        for (var i = 0; i < units; i++)
        {
            ids[i] = await w.UnitAsync(f, ut);
        }

        if (vatPercent is { } vat)
        {
            await tx.ExecAsync(
                "INSERT INTO core.fee_rules(facility_id, code, fee_type, calculation_method, rate_percent, grace_days, valid_from) VALUES ($1, $2, 'tax', 'percentage', $3, 0, DATE '2000-01-01')",
                f, PgWorld.U("VAT"), vat);
        }

        await tx.CommitAsync();
        return new Site(f, ut, rate, ids);
    }

    public static async Task<long[]> CustomersAsync(PostgresServiceFixture fx, int count)
    {
        await using var tx = await PgTx.BeginAsync(fx.DataSource);
        var w = new PgWorld(tx);
        var ids = new long[count];
        for (var i = 0; i < count; i++)
        {
            ids[i] = await w.CustomerAsync();
        }

        await tx.CommitAsync();
        return ids;
    }

    public static async Task<long> PromotionAsync(PostgresServiceFixture fx, string code, decimal fixedDiscount, int? usageLimit)
    {
        await using var tx = await PgTx.BeginAsync(fx.DataSource);
        var id = await tx.InsertIdAsync(
            "INSERT INTO core.promotions(code, name, discount_type, discount_value, usage_limit, valid_from, valid_to) VALUES ($1, 'Promo', 'fixed', $2, $3, $4, $5) RETURNING id",
            code, fixedDiscount, usageLimit.HasValue ? (object)usageLimit.Value : new SqlNull(NpgsqlTypes.NpgsqlDbType.Integer), PgWorld.Ts(2000, 1, 1), PgWorld.Ts(2100, 1, 1));
        await tx.CommitAsync();
        return id;
    }

    /// <summary>Active employee assigned (facility_staff) to the facility since 2000.</summary>
    public static async Task<long> StaffAsync(PostgresServiceFixture fx, long facilityId)
    {
        await using var tx = await PgTx.BeginAsync(fx.DataSource);
        var w = new PgWorld(tx);
        var e = await w.EmployeeAsync();
        await w.AssignAsync(e, facilityId, "facility_staff", PgWorld.Ts(2000, 1, 1), null);
        await tx.CommitAsync();
        return e;
    }

    public static async Task ExecAsync(PostgresServiceFixture fx, string sql, params object?[] args)
    {
        await using var tx = await PgTx.BeginAsync(fx.DataSource);
        await tx.ExecAsync(sql, args);
        await tx.CommitAsync();
    }

    // ---------- read-only assertions helpers (own connection, sees committed data) ----------
    public static async Task<T> ScalarAsync<T>(PostgresServiceFixture fx, string sql, params object?[] args)
    {
        await using var tx = await PgTx.BeginAsync(fx.DataSource);
        return await tx.ScalarAsync<T>(sql, args);
    }

    public static async Task<List<object?[]>> RowsAsync(PostgresServiceFixture fx, string sql, params object?[] args)
    {
        await using var tx = await PgTx.BeginAsync(fx.DataSource);
        return await tx.RowsAsync(sql, args);
    }

    /// <summary>Walks the exception chain and returns the first PostgresException (null when none).</summary>
    public static PostgresException? FindPostgres(Exception? ex)
    {
        for (var e = ex; e != null; e = e.InnerException)
        {
            if (e is PostgresException pg)
            {
                return pg;
            }
        }

        return null;
    }
}
