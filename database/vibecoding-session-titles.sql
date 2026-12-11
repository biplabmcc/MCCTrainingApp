-- Gives the Vibe Coding recordings descriptive titles, taken from the course TOC.
-- Days 11 and 12 are not in the TOC; they continue the Day 10 final project.
-- Safe to run again: only sessions still named "Day N" are renamed, so later edits are kept.
-- Run after publish-vibecoding.ps1:
--   sqlcmd -S localhost -E -I -b -d MCCTrainingDB -i database\vibecoding-session-titles.sql
SET XACT_ABORT ON;
SET NOCOUNT ON;
BEGIN TRAN;

DECLARE @titles TABLE (DayNo INT PRIMARY KEY, Title NVARCHAR(200) NOT NULL);
INSERT @titles (DayNo, Title) VALUES
    (1,  N'Vibe Coding & Spec-Driven Development Fundamentals'),
    (2,  N'React Frontend Development with GitHub Copilot'),
    (3,  N'Angular Frontend Development with GitHub Copilot'),
    (4,  N'Extending Existing Applications with AI (MVC & .NET Core)'),
    (5,  N'AI-Assisted Debugging & Refactoring'),
    (6,  N'Encoding Our Existing Architecture & Standards for AI'),
    (7,  N'Enterprise Prompt Templates & AI for Requirements Analysis'),
    (8,  N'AI-Assisted Testing & Secure Vibe Coding'),
    (9,  N'Context, Agentic Workflows, MCP & Governance'),
    (10, N'Final Hands-On Project on an Existing Enterprise Application'),
    (11, N'Final Hands-On Project (Part 2)'),
    (12, N'Final Hands-On Project (Part 3)');

DECLARE @changed TABLE (SessionId INT NOT NULL);

UPDATE s SET s.Title = t.Title
OUTPUT inserted.SessionId INTO @changed
FROM dbo.Sessions s
JOIN dbo.Courses c ON c.CourseId = s.CourseId
JOIN @titles t ON s.Title = CONCAT(N'Day ', t.DayNo)
WHERE c.Title = N'Vibe Coding Training';

INSERT dbo.AuditLogs (UserId, Action, EntityName, EntityId)
SELECT NULL, N'Update', N'Session', CAST(SessionId AS NVARCHAR(50)) FROM @changed;

COMMIT;

SELECT s.SortOrder, s.Title
FROM dbo.Sessions s
JOIN dbo.Courses c ON c.CourseId = s.CourseId
WHERE c.Title = N'Vibe Coding Training'
ORDER BY s.SortOrder;
