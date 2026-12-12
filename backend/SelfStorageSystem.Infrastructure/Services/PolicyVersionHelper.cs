using Microsoft.EntityFrameworkCore;
using SelfStorageSystem.Domain.Entities;
using SelfStorageSystem.Infrastructure.Persistence;

namespace SelfStorageSystem.Infrastructure.Services;

internal static class PolicyVersionHelper
{
    public static DateOnly GetBusinessToday() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));

    public static async Task<PolicyVersion?> GetActivePolicyAsync(
        SelfStorageDbContext db,
        string policyType,
        DateOnly today,
        CancellationToken cancellationToken = default)
    {
        return await db.PolicyVersions
            .AsNoTracking()
            .Where(p => p.PolicyType == policyType
                     && p.ValidFrom <= today
                     && (p.ValidTo == null || p.ValidTo >= today))
            .OrderByDescending(p => p.ValidFrom)
            .ThenByDescending(p => p.Id)
            .FirstOrDefaultAsync(cancellationToken)
            ?? await db.PolicyVersions
                .AsNoTracking()
                .Where(p => p.PolicyType == policyType && p.ValidFrom <= today)
                .OrderByDescending(p => p.ValidFrom)
                .ThenByDescending(p => p.Id)
                .FirstOrDefaultAsync(cancellationToken)
            ?? await db.PolicyVersions
                .AsNoTracking()
                .Where(p => p.PolicyType == policyType)
                .OrderByDescending(p => p.ValidFrom)
                .ThenByDescending(p => p.Id)
                .FirstOrDefaultAsync(cancellationToken);
    }

    public static async Task<long> GetActivePolicyIdAsync(
        SelfStorageDbContext db,
        string policyType,
        DateOnly today,
        CancellationToken cancellationToken = default)
    {
        var policy = await GetActivePolicyAsync(db, policyType, today, cancellationToken);
        if (policy != null) return policy.Id;

        var anyPolicyId = await db.PolicyVersions
            .AsNoTracking()
            .Where(p => p.ValidFrom <= today)
            .OrderByDescending(p => p.ValidFrom)
            .Select(p => p.Id)
            .FirstOrDefaultAsync(cancellationToken);

        return anyPolicyId > 0 ? anyPolicyId : 1;
    }
}
