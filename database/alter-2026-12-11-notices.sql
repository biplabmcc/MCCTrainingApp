-- Adds the home page noticeboard table to an existing database. Safe to run more than once.
SET XACT_ABORT ON; SET NOCOUNT ON;
BEGIN TRAN;
IF OBJECT_ID(N'dbo.Notices', N'U') IS NULL
    CREATE TABLE dbo.Notices
    (
        NoticeId  INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Notices PRIMARY KEY,
        Title     NVARCHAR(200)  NOT NULL,
        Message   NVARCHAR(2000) NOT NULL,
        IsActive  BIT            NOT NULL CONSTRAINT DF_Notices_IsActive DEFAULT 1,
        CreatedAt DATETIME2(3)   NOT NULL CONSTRAINT DF_Notices_At DEFAULT SYSUTCDATETIME()
    );
COMMIT;
