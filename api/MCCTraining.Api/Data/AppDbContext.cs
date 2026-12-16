using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace MCCTraining.Api.Data;

/// <summary>Maps to the schema in database/MCCTrainingDB.sql. The script owns the schema; no EF migrations.</summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<UserToken> UserTokens => Set<UserToken>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<Session> Sessions => Set<Session>();
    public DbSet<Enrollment> Enrollments => Set<Enrollment>();
    public DbSet<SessionProgress> SessionProgress => Set<SessionProgress>();
    public DbSet<Assignment> Assignments => Set<Assignment>();
    public DbSet<AssignmentAllocation> AssignmentAllocations => Set<AssignmentAllocation>();
    public DbSet<Question> Questions => Set<Question>();
    public DbSet<QuestionOption> QuestionOptions => Set<QuestionOption>();
    public DbSet<Submission> Submissions => Set<Submission>();
    public DbSet<SubmissionAnswer> SubmissionAnswers => Set<SubmissionAnswer>();
    public DbSet<SubmissionAnswerOption> SubmissionAnswerOptions => Set<SubmissionAnswerOption>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    public DbSet<ContactMessage> ContactMessages => Set<ContactMessage>();
    public DbSet<Notice> Notices => Set<Notice>();
    public DbSet<TrainingEvent> TrainingEvents => Set<TrainingEvent>();

    protected override void ConfigureConventions(ModelConfigurationBuilder b)
    {
        b.Properties<DateTime>().HaveConversion<UtcConverter>();
        b.Properties<decimal>().HavePrecision(7, 2);
    }

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<ContactMessage>().ToTable("ContactMessages").HasKey(x => x.MessageId);
        b.Entity<Notice>().ToTable("Notices").HasKey(x => x.NoticeId);
        b.Entity<TrainingEvent>().ToTable("TrainingEvents").HasKey(x => x.EventId);
        b.Entity<User>().ToTable("Users").HasKey(x => x.UserId);
        b.Entity<Role>(e => { e.ToTable("Roles").HasKey(x => x.RoleId); e.Property(x => x.RoleId).ValueGeneratedNever(); });
        b.Entity<UserRole>().ToTable("UserRoles").HasKey(x => new { x.UserId, x.RoleId });
        b.Entity<UserToken>(e => { e.ToTable("UserTokens").HasKey(x => x.TokenId); e.Property(x => x.TokenType).IsUnicode(false); });
        b.Entity<Course>(e => { e.ToTable("Courses").HasKey(x => x.CourseId); e.Property(x => x.Status).IsUnicode(false); });
        b.Entity<Session>().ToTable("Sessions").HasKey(x => x.SessionId);
        b.Entity<Enrollment>().ToTable("Enrollments").HasKey(x => x.EnrollmentId);
        b.Entity<SessionProgress>().ToTable("SessionProgress").HasKey(x => new { x.UserId, x.SessionId });
        b.Entity<Assignment>(e => { e.ToTable("Assignments").HasKey(x => x.AssignmentId); e.Property(x => x.Status).IsUnicode(false); });
        b.Entity<AssignmentAllocation>().ToTable("AssignmentAllocations").HasKey(x => x.AllocationId);
        b.Entity<Question>(e => { e.ToTable("Questions").HasKey(x => x.QuestionId); e.Property(x => x.QuestionType).IsUnicode(false); });
        b.Entity<QuestionOption>().ToTable("QuestionOptions").HasKey(x => x.OptionId);
        b.Entity<AuditLog>().ToTable("AuditLogs").HasKey(x => x.AuditId);

        // Tables with triggers must be declared so EF avoids the plain OUTPUT clause.
        b.Entity<Submission>(e =>
        {
            e.ToTable("Submissions", t => t.HasTrigger("trg_Submissions_Protect")).HasKey(x => x.SubmissionId);
            e.Property(x => x.Status).IsUnicode(false);
        });
        b.Entity<SubmissionAnswer>().ToTable("SubmissionAnswers", t => t.HasTrigger("trg_SubmissionAnswers_Protect"))
            .HasKey(x => x.AnswerId);
        b.Entity<SubmissionAnswerOption>().ToTable("SubmissionAnswerOptions", t => t.HasTrigger("trg_SubmissionAnswerOptions_Protect"))
            .HasKey(x => new { x.AnswerId, x.OptionId });
    }

    private sealed class UtcConverter() : ValueConverter<DateTime, DateTime>(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
}
