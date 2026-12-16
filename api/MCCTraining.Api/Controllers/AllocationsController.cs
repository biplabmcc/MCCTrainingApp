using MCCTraining.Api.Data;
using MCCTraining.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MCCTraining.Api.Controllers;

/// <summary>Who each assignment is given to. Only administrators allocate and withdraw.</summary>
[ApiController, Route("api/v1/admin"), Authorize(Roles = RoleNames.Admin)]
public class AllocationsController(AppDbContext db, AuditService audit, IConfiguration config) : ControllerBase
{
    private bool OpenEnrollment => config.GetValue("Training:OpenEnrollment", true);

    /// <summary>Assignments that can be allocated: published, in a published course.</summary>
    [HttpGet("allocations/assignments")]
    public async Task<List<AllocatableAssignment>> Assignments() => await (
        from a in db.Assignments
        join c in db.Courses on a.CourseId equals c.CourseId
        where a.Status == PublishStatus.Published && c.Status == PublishStatus.Published
        orderby c.Title
        select new AllocatableAssignment(a.AssignmentId, c.Title, a.Title,
            db.AssignmentAllocations.Count(x => x.AssignmentId == a.AssignmentId && x.IsActive))).ToListAsync();

    /// <summary>Learners who can receive the assignment or already have it.</summary>
    [HttpGet("assignments/{id:int}/allocations")]
    public async Task<IEnumerable<AllocationRow>> Learners(int id)
    {
        var assignment = await RequireAsync(id);
        var allocated = (await db.AssignmentAllocations.Where(x => x.AssignmentId == id && x.IsActive)
            .Select(x => x.UserId).ToListAsync()).ToHashSet();
        var attempts = (await db.Submissions.Where(s => s.AssignmentId == id).ToListAsync()).ToLookup(s => s.UserId);
        var eligible = (await Eligible(assignment.CourseId).Select(u => u.UserId).ToListAsync()).ToHashSet();
        var users = await db.Users.Where(u => eligible.Contains(u.UserId) || allocated.Contains(u.UserId))
            .OrderBy(u => u.FullName).ToListAsync();
        return users.Select(u => new AllocationRow(u.UserId, u.FullName, u.Email, allocated.Contains(u.UserId),
            // A submitted attempt outranks a later draft: it is what stops a withdrawal.
            attempts[u.UserId].OrderBy(s => s.Status == SubmissionStatus.Draft).ThenByDescending(s => s.AttemptNo)
                .FirstOrDefault()?.Status));
    }

    [HttpPost("assignments/{id:int}/allocations")]
    public async Task<IActionResult> Allocate(int id, AllocateRequest request)
    {
        var assignment = await RequireAsync(id);
        var ids = request.UserIds.Distinct().ToList();
        if (await Eligible(assignment.CourseId).CountAsync(u => ids.Contains(u.UserId)) != ids.Count)
            throw new ApiException(400, "Some of the selected people cannot receive this assignment. Refresh the page and try again.");

        var existing = await db.AssignmentAllocations.Where(x => x.AssignmentId == id && ids.Contains(x.UserId))
            .ToDictionaryAsync(x => x.UserId);
        var enrolled = (await db.Enrollments.Where(e => e.CourseId == assignment.CourseId && ids.Contains(e.UserId))
            .Select(e => e.UserId).ToListAsync()).ToHashSet();
        var added = 0;
        foreach (var userId in ids)
        {
            if (existing.TryGetValue(userId, out var allocation) && allocation.IsActive) continue;
            if (allocation is null)
                db.AssignmentAllocations.Add(allocation = new AssignmentAllocation { AssignmentId = id, UserId = userId });
            allocation.IsActive = true;
            allocation.AllocatedBy = User.UserId();
            allocation.AllocatedAt = DateTime.UtcNow;
            // With open enrolment the learner would be enrolled on their next visit anyway.
            if (!enrolled.Contains(userId))
                db.Enrollments.Add(new Enrollment { CourseId = assignment.CourseId, UserId = userId });
            audit.Add("Allocate", "Assignment", $"{id}:{userId}");
            added++;
        }
        await db.SaveChangesAsync();
        return Ok(new { added });
    }

    [HttpDelete("assignments/{id:int}/allocations/{userId:int}")]
    public async Task<IActionResult> Withdraw(int id, int userId)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        // Updating first locks the row, so a submission in progress finishes before the check below.
        var changed = await db.AssignmentAllocations.Where(x => x.AssignmentId == id && x.UserId == userId && x.IsActive)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.IsActive, false));
        if (changed == 0) throw ApiException.NotFound("Allocation");
        if (await db.Submissions.AnyAsync(s => s.AssignmentId == id && s.UserId == userId && s.Status != SubmissionStatus.Draft))
            throw new ApiException(409, "This learner has already submitted, so the assignment cannot be withdrawn.");
        audit.Add("Withdraw", "Assignment", $"{id}:{userId}");
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return NoContent();
    }

    /// <summary>Active learners; without open enrolment, only those enrolled in the course.</summary>
    private IQueryable<User> Eligible(int courseId)
    {
        var learner = RoleNames.Ids[RoleNames.Learner];
        var open = OpenEnrollment;
        return db.Users.Where(u => u.IsActive
            && db.UserRoles.Any(r => r.UserId == u.UserId && r.RoleId == learner)
            && (open || db.Enrollments.Any(e => e.UserId == u.UserId && e.CourseId == courseId)));
    }

    private async Task<Assignment> RequireAsync(int id) => await (
        from a in db.Assignments
        join c in db.Courses on a.CourseId equals c.CourseId
        where a.AssignmentId == id && a.Status == PublishStatus.Published && c.Status == PublishStatus.Published
        select a).FirstOrDefaultAsync() ?? throw ApiException.NotFound("Published assignment");
}
