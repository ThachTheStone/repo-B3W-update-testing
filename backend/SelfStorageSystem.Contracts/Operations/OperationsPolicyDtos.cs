using System.ComponentModel.DataAnnotations;

namespace SelfStorageSystem.Contracts.Operations;

public class OperationsPolicyVersionDto
{
    public long Id { get; set; }
    public string PolicyType { get; set; } = null!;
    public string Version { get; set; } = null!;
    public string Content { get; set; } = null!;
    public DateOnly ValidFrom { get; set; }
    public DateOnly? ValidTo { get; set; }
    public long? CreatedBy { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public bool IsActive { get; set; }
}

public class OperationsCreatePolicyVersionRequest
{
    [Required]
    [MaxLength(40)]
    public string PolicyType { get; set; } = null!;

    [Required]
    [MaxLength(40)]
    public string Version { get; set; } = null!;

    [Required]
    public string Content { get; set; } = null!;

    public DateOnly? ValidFrom { get; set; }
    public DateOnly? ValidTo { get; set; }
}
