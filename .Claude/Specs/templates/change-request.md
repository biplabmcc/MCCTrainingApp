# Change request: <short title>

Date: <yyyy-mm-dd> · Requested by: <role or name the user gives> · Affects: <FR-xx and spec files>

## Current rule
<quote the current spec or PRD line and where the code enforces it>

## Requested change
<in the requester's words, then restated in one sentence>

## Why
<the problem it solves>

## Impact
- Database: <tables, procedures, views; ALTER script needed?>
- API: <endpoints, DTOs, error numbers to map>
- Web: <screens>
- Rules in two places: <unlock rule, topic slugs, Player and progress, schema trio>
- Existing data: <what happens to current records; history must not change>
- Audit: <what is logged>

## Decision needed from the user
<list; do not choose for them>

## Plan
1. <step>

## Done when
- [ ] spec file, `traceability.md` and (if asked) `PRD.md` updated
- [ ] builds pass (`verify`)
- [ ] acceptance checks in `acceptance.md` re-run for affected rows
