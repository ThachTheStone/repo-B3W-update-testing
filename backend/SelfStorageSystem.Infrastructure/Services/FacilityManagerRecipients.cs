using Microsoft.EntityFrameworkCore;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Infrastructure.Persistence;

namespace SelfStorageSystem.Infrastructure.Services;

/// <summary>
/// Finds the Facility Managers of a facility. Work at a facility (new check-in, new move-out request)
/// is announced to the FM only. The FM then assigns one Staff, and only that Staff is notified.
/// </summary>
public static class FacilityManagerRecipients
{
    public static async Task<IReadOnlyList<long>> GetUserIdsAsync(
        SelfStorageDbContext dbContext,
        long facilityId,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        return await dbContext.StaffFacilityAssignments
            .AsNoTracking()
            .Where(sfa => sfa.FacilityId == facilityId
                && (sfa.EndsAt == null || sfa.EndsAt > now)
                && (sfa.AssignmentRole == RoleConstants.FacilityManager
                    || dbContext.UserRoles.Any(ur => ur.UserId == sfa.EmployeeId
                        && ur.Role.Code == RoleConstants.FacilityManager)))
            .Select(sfa => sfa.EmployeeId)
            .Distinct()
            .ToListAsync(cancellationToken);
    }
}
