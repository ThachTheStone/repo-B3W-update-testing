using Microsoft.Extensions.Caching.Memory;
using SelfStorageSystem.Application.Interfaces;

namespace SelfStorageSystem.Infrastructure.Services;

public sealed class LoginAttemptTracker(IMemoryCache cache) : ILoginAttemptTracker
{
    public const int MaxAttempts = 5;
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(15);
    public static readonly TimeSpan LockDuration = TimeSpan.FromMinutes(15);

    private sealed class AttemptState
    {
        public int Count;
        public DateTimeOffset? LockedUntil;
    }

    private static string NormalizeKey(string email) => $"login-attempts:{email.Trim().ToLowerInvariant()}";

    public bool IsLocked(string email, out TimeSpan remaining)
    {
        remaining = TimeSpan.Zero;
        if (!cache.TryGetValue(NormalizeKey(email), out AttemptState? state) || state?.LockedUntil == null)
            return false;

        var diff = state.LockedUntil.Value - DateTimeOffset.UtcNow;
        if (diff <= TimeSpan.Zero)
            return false;

        remaining = diff;
        return true;
    }

    public int RecordFailure(string email)
    {
        var key = NormalizeKey(email);
        var state = cache.GetOrCreate(key, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = Window;
            return new AttemptState();
        })!;

        lock (state)
        {
            state.Count++;
            if (state.Count >= MaxAttempts)
            {
                state.LockedUntil = DateTimeOffset.UtcNow.Add(LockDuration);
                cache.Set(key, state, LockDuration);
            }
            return state.Count;
        }
    }

    public void Reset(string email) => cache.Remove(NormalizeKey(email));
}
