# Student Onboarding Agent

Bulk-import students from the spreadsheets schools actually have: abbreviated or misspelled headers, extra columns, mixed formats. The agent maps the columns, with AI or by rule, and validates every row. An admin reviews and approves, then the agent creates the accounts, places students in their classes and sends password-setup links.

Extracted from the `lms_final_v1` LMS (`ai-modules/student-onboarding-agent` + its LMS pages). The module's code under `backend/src/` is the LMS code, apart from `backend/src/standalone/` (the new host) and **four files fixed in the audit**: `adapters/lms/PostgresLmsAdapter.js`, `integration/lmsOnboarding.js`, `import/ImportJobService.js` and `llm/providers/groq/GroqProvider.js`. Changed lines are marked `[standalone audit fix]`.

## Features

| Feature | Needs an AI key? |
|---|---|
| Upload `.xlsx`, download the official template | No |
| Exact-header mapping (the template maps 100% automatically) and manual mapping in the UI | No |
| **AI column mapping** for messy headers, with confidence scores. Student values are **masked** before anything is sent to the AI. | Yes |
| **AI suggestions for new custom fields** (e.g. "Bus Route"), which the admin approves, edits or rejects | Yes |
| Row validation (required fields, email, phone, dates, duplicates); custom fields with rename, retire and reactivate | No |
| Approve, then create student accounts, assign classes and respect plan limits (each step is repeat-safe) | No |
| Password setup: one-time emailed link, or temporary passwords set by the admin when email is off | No |

AI providers: **Gemini**, **Groq**, **Hugging Face**. The AI only ever sees headers and masked samples, and its proposals pass a deterministic guard. For example, a "Password" column can never be mapped.

## Quick start (Node.js 18.17+)

```bash
cp .env.example .env          # optional: AI key, email
npm run setup                 # installs the server + web app and builds it
npm start                     # http://localhost:5055
```

Sign in as `admin@demo.local` with the password `demo1234`, then upload a file from `samples/`:

- `students-template-format.xlsx`: 6 students. Every column maps with no AI key.
- `students-messy.xlsx`: headers like "Stu. Name", "Mob. No.", "Admsn Dt". Use it to show AI mapping, or to map columns by hand without a key.
- `student-import-template.xlsx`: the empty template.

| Command | What it does |
|---|---|
| `npm run demo` | Scripted import: the clean file is imported end to end, then the messy file shows its mapping. |
| `npm test` | The module's test suite (338 tests) on embedded PostgreSQL. |
| `npm run mapping:manual` | One real AI mapping call with your key. |
| `npm run samples` | Regenerates `samples/`. |
| `npm run start:module-only` | The original module-only API (parse and agent endpoints, no database). |

## Configuration (`.env`)

- **AI:** set `SOA_LLM_PROVIDER` to `gemini`, `groq` or `huggingface`.
  - Gemini also needs `SOA_LLM_MODEL` and `SOA_GEMINI_API_KEY`.
  - Groq needs `GROQ_API_KEY`.
  - Hugging Face needs `SOA_HUGGINGFACE_MODEL` and `SOA_HUGGINGFACE_API_KEY` or `HF_TOKEN`.
- **Email:** set `SOA_EMAIL_MODE`:
  - empty: the admin sets first passwords. This is the LMS default today.
  - `outbox`: messages are written to `data/outbox/*.eml`. Use this for demos.
  - `smtp`: real email, with `SOA_SMTP_*`.
- **Production:** set `SOA_DEMO_MODE=false` and `SOA_JWT_SECRET`.

## How it is built

```
frontend/ (React, LMS pages unchanged) ──> /api/auth/*          standalone login (JWT)
                                           /api/onboarding/*    THE MODULE (createLmsOnboardingRouter, unchanged)
                                           /api/student-setup/* THE MODULE (createStudentSetupRouter, unchanged, rate-limited)
                                           /api/directory/students  standalone list of students
                                           /module/*            the module's original parse-only API
                                                 │ SQL
                                           embedded PostgreSQL (PGlite) ── schema.sql (users, students, classrooms, soa_*)
```

### What was extracted

- `backend/src/**`: Excel parsing, mapping (exact matcher, AI prompt, sample masker, guard), validation, import jobs, the approved-import executor, custom fields, student setup tokens and emails, the Postgres adapters, the providers (Gemini, Groq, Hugging Face) and the tool registry.
- `config/studentSchema.json`.
- `backend/test/**`.
- Pages: `StudentImport.jsx` (2,158 lines), `StudentCustomFields.jsx` and `StudentSetupPassword.jsx`.

### LMS dependencies removed, and what replaces them

| In the LMS | Standalone replacement |
|---|---|
| LMS PostgreSQL + `pg-db.js` | `backend/src/standalone/embeddedDatabase.js` (PGlite, the same SQL translation) |
| LMS migrations | `backend/src/standalone/schema.sql`: 9 tables extracted from the LMS migration |
| LMS `routes/onboardingRoutes.js`, auth, tenant check, rate limit | `backend/src/standalone/server.js`, mounted the same way |
| LMS SMTP (`services/onboardingEmailAdapter.js`) | `backend/src/standalone/emailAdapters.js` (SMTP via nodemailer, demo outbox, or off). It never pretends a message was delivered. |
| LMS Users page | `frontend/src/pages/StudentsList.jsx` |
| `AdminLayout`, `auth.jsx`, `TranslationContext` | Shims in `frontend/src`, with English text from the LMS dictionaries |
| Tests on the LMS PostgreSQL test server | `backend/test/fixtures/lmsTestDatabase.js` now uses in-memory PGlite |

### Test results (this extraction)

On both Node 18 and Node 22, **355 of 355 tests pass**, on a clean install in an isolated folder.

The 10 earlier failures came from LMS commit `e86611d` and from the first LMS V4 import. Both changed behaviour without updating tests. Each was investigated (`../FINAL_AUDIT_REPORT.md`, Task 2):
- **Classroom placement (code fixed).**
  - Creating a classroom for an unmatched class name is now **opt-in** (`SOA_AUTO_CREATE_CLASSROOMS=true`). It used to happen for every typo.
  - The stray write to `users.classroom_id` was removed.
  - The new "Grade 10 / 10th / Section A" matching is kept and now has tests (`ClassroomMatching.test.js`).
- **Custom field from a mapped column (code fixed).** Without an AI suggestion, a custom field can now be created only from a column that is **not already mapped** to a standard field, which is how the UI offers it. Before, "Student Name" could be silently re-targeted and `fullName` lost.
- **Retired fields (tests updated).** Reactivation is deliberate (`unretire` routes, and the UI says "you can reactivate it at any time"). The two tests now assert that behaviour more strictly; each change is marked `[standalone audit]`.
- **Groq provider:** error messages no longer contain the provider's response body (`GroqProvider.test.js`).
- **New:** `StandaloneServer.test.js` covers login, roles and school isolation over HTTP.

## Customising for a client

- **Fields:** edit `config/studentSchema.json` (canonical fields, header synonyms, formats). The template and the AI prompt follow it automatically.
- **Email text and the "Core5 LMS" product name:** `backend/src/onboarding/setupEmail.js`.
- **Plan limits:** `DEFAULT_STUDENT_LIMITS` in `backend/src/adapters/lms/PostgresLmsAdapter.js`.
- **Writing into the client's system instead of the embedded DB:** implement the `LmsAdapter` interface (`backend/src/adapters/lms/LmsAdapter.js`). A `FakeLmsAdapter` is included as a template.
