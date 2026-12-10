# Publishes the recordings in TrainingResources\VibeCoding\Vedio as one course (local development).
# Safe to run again: existing links and sessions are skipped.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$source = Join-Path $root 'TrainingResources\VibeCoding\Vedio'
$published = Join-Path $root 'TrainingResources\_published'
New-Item -ItemType Directory -Force $published | Out-Null
$folder = (New-Object -ComObject Shell.Application).Namespace($source)

$sql = @"
SET XACT_ABORT ON; SET NOCOUNT ON; BEGIN TRAN;
DECLARE @course INT = (SELECT CourseId FROM dbo.Courses WHERE Title = N'Vibe Coding Training');
IF @course IS NULL
BEGIN
    INSERT dbo.Courses (Title, Description, Status, CreatedBy)
    SELECT TOP (1) N'Vibe Coding Training', N'Recorded Vibe Coding training sessions.', 'Published', u.UserId
    FROM dbo.Users u WHERE u.Email = N'admin@mcc.local';
    SET @course = SCOPE_IDENTITY();
END

"@

foreach ($file in Get-ChildItem $source -Filter *.mp4) {
    if ($file.BaseName -notmatch '_Day (\d+)_(.+)$') { Write-Warning "Skipped (unexpected name): $($file.Name)"; continue }
    $day = [int]$Matches[1]; $date = $Matches[2].Replace("'", "''")
    $id = "vibecoding-day$day"
    $link = Join-Path $published "$id.mp4"
    # A hard link gives the app a safe file ID without copying or renaming the recording.
    if (-not (Test-Path $link)) { New-Item -ItemType HardLink -Path $link -Target $file.FullName | Out-Null }
    $seconds = [int]($folder.ParseName($file.Name).ExtendedProperty('System.Media.Duration') / 1e7)
    $sql += @"
IF NOT EXISTS (SELECT 1 FROM dbo.Sessions WHERE CourseId = @course AND DriveFileId = N'$id')
    INSERT dbo.Sessions (CourseId, Title, Description, DriveFileId, DurationSeconds, SortOrder)
    VALUES (@course, N'Day $day', N'Recorded on $date', N'$id', $seconds, $day);

"@
}
$sql += "COMMIT; SELECT SortOrder, Title, DriveFileId, DurationSeconds FROM dbo.Sessions WHERE CourseId = @course ORDER BY SortOrder;"

$script = Join-Path $env:TEMP 'publish-vibecoding.sql'
Set-Content $script $sql -Encoding UTF8
sqlcmd -S localhost -E -I -b -d MCCTrainingDB -W -i $script
if ($LASTEXITCODE -ne 0) { throw 'Publishing failed.' }

Push-Location (Join-Path $root 'api\MCCTraining.Api')
dotnet user-secrets set 'Video:LocalFolder' $published | Out-Null
Pop-Location
"Video folder set to $published"
