-- Adds the calendar's training events table to an existing database. Safe to run more than once.
SET XACT_ABORT ON; SET NOCOUNT ON;
BEGIN TRAN;
IF OBJECT_ID(N'dbo.TrainingEvents', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.TrainingEvents
    (
        EventId   INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TrainingEvents PRIMARY KEY,
        Title     NVARCHAR(200)  NOT NULL,
        EventDate DATE           NOT NULL,
        StartTime TIME(0)        NULL,
        Details   NVARCHAR(1000) NULL,
        IsActive  BIT            NOT NULL CONSTRAINT DF_TrainingEvents_IsActive DEFAULT 1,
        CreatedAt DATETIME2(3)   NOT NULL CONSTRAINT DF_TrainingEvents_At DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_TrainingEvents_Date ON dbo.TrainingEvents(EventDate);
END
COMMIT;
