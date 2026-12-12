namespace SelfStorageSystem.Application.Interfaces;

public interface ILoginAttemptTracker
{
    bool IsLocked(string email, out TimeSpan remaining);
    int RecordFailure(string email);
    void Reset(string email);
}
