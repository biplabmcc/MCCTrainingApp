# Open questions

Each needs the user's decision. Claude must not answer them. "Code assumes" records what the code does today, not an approved rule. When the user decides, write the answer in "Decision", date it, and update the matching spec and, if asked, `PRD.md`.

## From PRD section 14
| # | Question | Code assumes today | Decision |
|---|---|---|---|
| 1 | Internal staff with Google Workspace accounts, or external participants? | Email and password; open registration with approval | Open |
| 2 | Assignment per course, or one after every pair of sessions? | One per course | Open |
| 3 | Should answers be scored, or only recorded? | Choice questions auto-scored; text scored by evaluators | Open |
| 4 | Are retakes allowed? | `MaxAttempts` default 1; administrator can raise it | Open |
| 5 | How many users and concurrent viewers? | PRD assumes 500 and 100 | Open |
| 6 | Hosting: IIS on-premises or Azure? | API serves the built SPA from `wwwroot`, same origin | Open |
| 7 | Certificates in a later release? | Not built | Open |
| 8 | Retention period for submission records? | Kept indefinitely; never hard-deleted | Open |

## Found while writing the specs
| # | Question | Where it matters | Decision |
|---|---|---|---|
| 9 | Should the session duration be read from the Drive file instead of typed by an administrator? | Spec 03: completion depends on the typed `DurationSeconds` | Open |
| 10 | What does "publish result" mean for a learner: visible at evaluation, or a separate action? | Spec 05 | Open |
| 11 | Are email notifications (FR-27) wanted now, and what sends them? | Spec 05, 06 | Open |
| 12 | Is open enrolment (every published course for every user) intended to stay? | Spec 06; removing an enrolment is not lasting while it is on | Open |
| 13 | Who approves self-registered users, and how are they told? | Spec 01, 06 | Open |
| 14 | Is the topic-by-title-prefix rule permanent, or should a course carry a topic? | Spec 07 | Open |
| 15 | What should happen when a learner fails (`PassMarks`)? | Spec 04 | Open |
| 16 | May a published course's sessions be removed or reordered once learners have progress? | Spec 02 | Open |
| 17 | PRD says ASP.NET Core Identity; code uses `PasswordHasher` with its own tables. Update the PRD? | Spec 01 | Open |
