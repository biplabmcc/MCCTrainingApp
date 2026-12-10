/* Draft assignment for the "Vibe Coding Training" course.
   Run: sqlcmd -S localhost -E -I -b -d MCCTrainingDB -f 65001 -i vibecoding-assignment.sql */
SET XACT_ABORT ON; SET NOCOUNT ON;
BEGIN TRAN;

DECLARE @course INT = (SELECT CourseId FROM dbo.Courses WHERE Title = N'Vibe Coding Training');
IF @course IS NULL THROW 50000, 'Publish the course first.', 1;
IF EXISTS (SELECT 1 FROM dbo.Assignments WHERE CourseId = @course) THROW 50000, 'This course already has an assignment.', 1;

INSERT dbo.Assignments (CourseId, Title, Instructions, MaxAttempts, PassMarks)
VALUES (@course, N'Vibe Coding Assignment',
        N'Answer all questions. For the written answers, use examples from your own work where you can. Do not include passwords or customer data.',
        1, 24);
DECLARE @a INT = SCOPE_IDENTITY();

DECLARE @q TABLE (No INT, Type VARCHAR(20), Marks DECIMAL(5,2), Text NVARCHAR(2000));
INSERT @q VALUES
 (1,  'SingleChoice',   2, N'What best describes "vibe coding"?'),
 (2,  'SingleChoice',   2, N'Which prompt is most likely to produce useful code?'),
 (3,  'SingleChoice',   2, N'AI-generated code compiles without errors. What should you do next?'),
 (4,  'SingleChoice',   2, N'The assistant''s fix for a bug did not work. What is the best next step?'),
 (5,  'SingleChoice',   2, N'How should a large feature be given to an AI coding assistant?'),
 (6,  'SingleChoice',   2, N'Why commit your work to version control before asking an AI to make wide changes?'),
 (7,  'MultipleChoice', 4, N'Which of these should NOT be pasted into a public AI tool? Select all that apply.'),
 (8,  'MultipleChoice', 4, N'What should you check when reviewing AI-generated code? Select all that apply.'),
 (9,  'ShortText',      5, N'Write a prompt you would give an AI assistant to add a login form with validation. Include the context and constraints it needs.'),
 (10, 'LongText',      15, N'Describe a small application or feature you would build using vibe coding. Explain how you would break it into steps, verify the output and manage the risks.');

INSERT dbo.Questions (AssignmentId, QuestionText, QuestionType, Marks, SortOrder)
SELECT @a, Text, Type, Marks, No FROM @q;

DECLARE @o TABLE (No INT, Sort INT, Correct BIT, Text NVARCHAR(1000));
INSERT @o VALUES
 (1,1,1,N'Building software by describing intent in natural language and iterating on AI-generated code'),
 (1,2,0,N'Writing code while listening to music'),
 (1,3,0,N'Copying code from forums without changes'),
 (1,4,0,N'Designing screens without writing any software'),
 (2,1,0,N'Make an app.'),
 (2,2,1,N'Add email validation to the registration form in React; show the error below the field and keep the existing styling.'),
 (2,3,0,N'Fix everything.'),
 (2,4,0,N'Write the best code possible.'),
 (3,1,0,N'Deploy it, because it compiles'),
 (3,2,1,N'Read it and test the behaviour, including failure cases'),
 (3,3,0,N'Ask the assistant whether it is correct and accept the answer'),
 (3,4,0,N'Delete the tests that might fail'),
 (4,1,0,N'Repeat the same request until it works'),
 (4,2,1,N'Give the exact error message, steps to reproduce and what you expected'),
 (4,3,0,N'Say only "it is still broken"'),
 (4,4,0,N'Rewrite the whole project'),
 (5,1,0,N'As one request covering everything'),
 (5,2,1,N'As small steps that can each be checked before moving on'),
 (5,3,0,N'Without any requirements, so the assistant can be creative'),
 (5,4,0,N'Only after all the code has been written by hand'),
 (6,1,1,N'So you can review the differences and roll back if needed'),
 (6,2,0,N'So the code runs faster'),
 (6,3,0,N'So the assistant cannot read the files'),
 (6,4,0,N'Because the code will not compile otherwise'),
 (7,1,1,N'Database passwords'),
 (7,2,1,N'Customer personal data'),
 (7,3,1,N'Private API keys'),
 (7,4,0,N'A general question about language syntax'),
 (8,1,1,N'It meets the requirement'),
 (8,2,1,N'It handles user input securely'),
 (8,3,1,N'Any new libraries it adds are real, maintained and permitted'),
 (8,4,0,N'It is as long as possible');

INSERT dbo.QuestionOptions (QuestionId, OptionText, IsCorrect, SortOrder)
SELECT q.QuestionId, o.Text, o.Correct, o.Sort
FROM @o o JOIN dbo.Questions q ON q.AssignmentId = @a AND q.SortOrder = o.No;

/* Mix the display order so the position does not give the answer away. */
UPDATE o SET SortOrder = m.NewSort
FROM dbo.QuestionOptions o
JOIN dbo.Questions q ON q.QuestionId = o.QuestionId AND q.AssignmentId = @a
JOIN (VALUES (1,1,3),(1,3,1), (2,2,4),(2,4,2), (3,1,2),(3,2,1), (4,2,3),(4,3,2),
             (6,1,4),(6,4,1), (7,2,4),(7,4,2), (8,1,4),(8,4,1)) m (QuestionNo, OldSort, NewSort)
  ON m.QuestionNo = q.SortOrder AND m.OldSort = o.SortOrder;

COMMIT;
SELECT a.Status, a.PassMarks, COUNT(*) AS Questions, SUM(q.Marks) AS TotalMarks
FROM dbo.Assignments a JOIN dbo.Questions q ON q.AssignmentId = a.AssignmentId
WHERE a.AssignmentId = @a GROUP BY a.Status, a.PassMarks;
