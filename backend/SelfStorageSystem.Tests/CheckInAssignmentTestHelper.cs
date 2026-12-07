using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SelfStorageSystem.Infrastructure.Persistence;

namespace SelfStorageSystem.Tests;

/// <summary>
/// Issue #56 (D13): Staff may only hand over a reservation that the Facility Manager assigned to them.
/// HTTP tests that exercise check-in use this to put the FM assignment in place before the Staff step.
/// </summary>
internal static class CheckInAssignmentTestHelper
{
    public static async Task AssignStaffAsync(IServiceProvider services, long reservationId, string staffEmail)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
        var staffId = await db.Users.Where(u => u.Email == staffEmail).Select(u => u.Id).SingleAsync();
        var reservation = await db.Reservations.SingleAsync(r => r.Id == reservationId);
        reservation.AssignedStaffId = staffId;
        reservation.AssignedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();
    }
}
