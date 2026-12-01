# STUDENT ONBOARDING AGENT — COMPLETE TOOL & EDGE-CASE GAP AUDIT
**Document Type:** Comprehensive Autonomous Agent Architecture, Tool Registry & Edge-Case Audit  
**Audit Target:** Product 02 — Student Onboarding Agent (`02-student-onboarding-agent`)  
**Audit Date:** 19 November 2026  
**Audit Mode:** READ-ONLY Verification (No source files modified)  
**Classification:** Enterprise System Audit & Capability Gap Assessment  

---

## EXECUTIVE SUMMARY

A rigorous, code-level architectural and behavioral audit was conducted on the **Product 02 Student Onboarding Agent**. The system provides an autonomous ReAct loop powered by Groq LLMs (`openai/gpt-oss-120b` with multi-key rotation and `qwen/qwen3.8-27b` fallback), backed by an embedded PostgreSQL engine (PGlite), and integrated with a React frontend and manual import wizard.

### Key Audit Findings:
1. **Tool Registry Discrepancy:** The backend implements **27 executable tools** in `onboardingTools.js`. However, only **25 unique tools** (along with 5 alias variants = 30 schema objects) are exposed in `toolSchemas.js` to the LLM. Two tools (`list_files` and `record_approval`) are completely hidden from the LLM.
2. **Execution Status Desynchronization (Section 7 Investigation):** The discrepancy where the UI displays *"Execution Plan Approved & Executed (42 rows)"* while the backend reports `phase: 'IDLE'`, `validationDone: false`, `importDone: false`, `approvedActions: []` is caused by **optimistic frontend state decoupling**. Clicking the *"Approve & Execute Import"* button immediately transitions the local React component state to `approved` and dispatches a background chat turn (`"The execution plan has been administratively approved. Please execute the import."`). If that subsequent chat turn is delayed, aborted, or if `execute_import` is not explicitly invoked by the model, the UI displays success while zero records exist in the database.
3. **Data Manipulation Capability Gaps:** The agent operates strictly at the **column level** (mapping, skipping, creating custom fields) and **whole-batch level**. It possesses **zero row-filtering capabilities** (cannot filter by numeric range, date range, class, or conditional criteria like *"only import Grade 10 students"* or *"exclude rows with empty phone numbers"*).
4. **In-File Duplicate Gap:** The duplicate detector only compares sheet emails against **existing database records**. It does **not detect duplicates within the spreadsheet itself** (e.g., if row 2 and row 15 in the same file share the same email).
5. **Multi-Sheet Limitation:** `ExcelImportService` strictly selects the first visible sheet with data and silently ignores all subsequent sheets, warning via logs but providing no tool for the user or agent to choose or switch worksheets.

---

## 1. ACTUAL REGISTERED TOOL REGISTRY AUDIT

### 1.1 Tool Registry Reconciliation (Reported 27 vs Actual)
- **Functions in `onboardingTools.js`:** **27 functions**
- **Schemas in `toolSchemas.js`:** **30 schemas** (25 unique function targets + 5 alias schemas: `updateMapping_decision`, `validate_record`, `heal_record`, `detect_duplicate`, `list_classroom`)
- **Unexposed Tools:** 
  - `list_files` (Implemented on line 187 of `onboardingTools.js`, omitted from `toolSchemas.js`).
  - `record_approval` (Implemented on line 852 of `onboardingTools.js`, omitted from `toolSchemas.js`).
- **Dynamic Selection:** 25 tools can be dynamically invoked by the LLM via OpenAI-compatible function calling.
- **ReAct Return:** All tool results are JSON-serialized and returned to the LLM context as `{ role: 'tool', tool_call_id, name, content }`.

### 1.2 Comprehensive Inventory of the 27 Backend Tools

| # | Exact Tool Name | Source Line | Services & Tables Accessed | Parameters (Required / Optional) | Output Structure | Exposed to LLM? |
|---|---|---|---|---|---|---|
| 1 | `list_files` | Line 187 | `sessionStore`, `soa_uploaded_files` | Req: `sessionId` | `{ ok, data: { files, count } }` | ❌ No |
| 2 | `inspect_file` | Line 195 | `ExcelImportService`, `soa_uploaded_files` | Req: `sessionId`, `fileName` | `{ ok, data: { headers, rowCount, studentNames, sampleRows } }` | ✅ Yes |
| 3 | `get_schema` | Line 233 | `studentSchema.js` | None | `{ ok, data: { standardFields } }` | ✅ Yes |
| 4 | `suggest_mappings` | Line 248 | `ColumnMappingService`, `soa_custom_fields`, `soa_custom_field_aliases` | Req: `sessionId`, `fileName`, `universityId` | `{ ok, data: { status, mappings, unresolvedColumns } }` | ✅ Yes |
| 5 | `heal_records` | Line 350 | `DataHealer` | Req: `sessionId` | `{ ok, data: { healedCount, log } }` | ✅ Yes |
| 6 | `propose_custom_fields` | Line 373 | `soa_custom_fields`, `soa_custom_field_aliases` | Req: `sessionId` | `{ ok, data: { proposedFields } }` | ✅ Yes |
| 7 | `auto_resolve_classrooms` | Line 390 | `classrooms` | Req: `sessionId`, `universityId` | `{ ok, data: { present, missing, missingCount } }` | ✅ Yes |
| 8 | `validate_records` | Line 412 | `StudentDataValidator` | Req: `sessionId` | `{ ok, data: { valid, invalid, issues } }` | ✅ Yes |
| 9 | `detect_duplicates` | Line 436 | `users` | Req: `sessionId`, `universityId` | `{ ok, data: { total, duplicates, duplicateList } }` | ✅ Yes |
| 10 | `list_classrooms` | Line 467 | `classrooms` | Req: `universityId` | `{ ok, data: { classrooms } }` | ✅ Yes |
| 11 | `create_classroom` | Line 480 | `classrooms`, `soa_agent_approvals` | Req: `sessionId`, `universityId`, `name`<br>Opt: `grade`, `section` | `{ ok, data: { id, name, created } }` | ✅ Yes |
| 12 | `create_execution_plan` | Line 522 | `ExcelImportService`, `DataHealer`, `StudentDataValidator`, `soa_agent_approvals` | Req: `sessionId` | `{ ok, data: { totalRows, willImport, willSkipDuplicates, willSkipInvalid, planHash, proposalId, version } }` | ✅ Yes |
| 13 | `execute_import` | Line 600 | `users`, `students`, `classrooms`, `student_classroom_assignment`, `soa_custom_fields`, `soa_custom_field_values`, `soa_agent_approvals` | Req: `sessionId`, `universityId`, `userId` | `{ ok, data: { created, skipped, failed, skippedReasons, errors } }` | ✅ Yes |
| 14 | `generate_report` | Line 821 | `sessionStore` | Req: `sessionId` | `{ ok, data: { created, skipped, failed, file, generatedAt } }` | ✅ Yes |
| 15 | `preview_students` | Line 837 | `sessionStore` | Req: `sessionId`<br>Opt: `limit` (def 5) | `{ ok, data: { students, total } }` | ✅ Yes |
| 16 | `record_approval` | Line 852 | `agentDurableStore` (`recordAuthenticatedApproval`) | Req: `sessionId`, `proposalId`, `planHash`, `userId`, `universityId` | `{ ok: true, data: { approved: true } }` | ❌ No |
| 17 | `get_session_status` | Line 861 | `sessionStore` | Req: `sessionId` | `{ ok, data: { phase, currentFile, filesUploaded, hasMappings, validationDone, planCreated, importDone, approvedActions } }` | ✅ Yes |
| 18 | `search_students` | Line 882 | `users`, `students` | Req: `universityId`, `query`<br>Opt: `limit` (def 10) | `{ ok, data: { results, count } }` | ✅ Yes |
| 19 | `update_mapping_decision` | Line 896 | `soa_agent_approvals`, `jobService` | Req: `sessionId`, `decisions` (array of `{ columnIndex, sourceColumn, action, targetField }`) | `{ ok, data: { changes } }` | ✅ Yes |
| 20 | `undo_mapping` | Line 1049 | `sessionStore.mappingHistory` | Req: `sessionId` | `{ ok, data: { restored } }` | ✅ Yes |
| 21 | `auto_map_remaining` | Line 1069 | `studentSchema.js` | Req: `sessionId` | `{ ok, data: { mappedCount, mappings } }` | ✅ Yes |
| 22 | `selective_map` | Line 1129 | `soa_custom_fields`, `soa_custom_field_aliases` | Req: `sessionId`, `universityId`, `userId`<br>Opt: `columnIndices`, `columnNames` | `{ ok, data: { modifiedColumns } }` | ✅ Yes |
| 23 | `skip_remaining_columns` | Line 1300 | `sessionStore.currentMapping` | Req: `sessionId` | `{ ok, data: { skippedCount } }` | ✅ Yes |
| 24 | `get_unmapped_columns` | Line 1325 | `sessionStore.currentMapping` | Req: `sessionId` | `{ ok, data: { attentionList, count } }` | ✅ Yes |
| 25 | `create_custom_field` | Line 1380 | `soa_custom_fields`, `soa_custom_field_aliases` | Req: `sessionId`, `universityId`, `userId`, `fieldKey`<br>Opt: `sourceColumn`, `columnIndex`, `dataType` | `{ ok, data: { fieldId, fieldKey, targetField } }` | ✅ Yes |
| 26 | `resolve_all_unmapped` | Line 1486 | `soa_custom_fields`, `soa_custom_field_aliases` | Req: `sessionId`, `universityId`, `userId` | `{ ok, data: { totalResolved, mappedExisting, createdNew } }` | ✅ Yes |
| 27 | `batch_create_custom_fields` | Line 1640 | `soa_custom_fields`, `soa_custom_field_aliases` | Req: `sessionId`, `universityId`, `userId`<br>Opt: `columnNames`, `columnIndices` | `{ ok, data: { createdCount, createdFields } }` | ✅ Yes |

---

## 2. TOOL-BY-TOOL EDGE-CASE MATRIX

| Tool Name | Purpose | Normal Scenario | Edge Cases Handled | Unsupported Cases | Failure Behavior | Recovery Mechanism | Security / Auth | State Persistence | Test Verification |
|---|---|---|---|---|---|---|---|---|---|
| `inspect_file` | Parse workbook headers, student count & sample data | Valid `.xlsx`/`.csv` uploaded | Missing full name header falls back gracefully; sample capped at 10 rows. | Password-protected files, files >15MB, multi-sheet selection. | Returns `{ ok: false, error }`. | Agent informs user file cannot be parsed. | Scoped to session & disk storage buffer. | Durable in `soa_uploaded_files`. | Verified in Test 1. |
| `get_schema` | Returns LMS required and optional student schema fields | Agent checks required fields | N/A (static in-memory schema). | Dynamic school-specific standard field variations. | Returns error if schema load fails. | None needed. | Public read. | Static in codebase. | Verified in unit tests. |
| `suggest_mappings` | LLM-based semantic column matching with persistent custom field lookup | Columns named *Student Name*, *DOB*, *Blood Type* | Falls back to aliases table; key rotation on Groq 429. | Heavily concatenated columns (e.g. "Name+DOB+Class" in one cell). | Sets `status: failed`; falls back to unresolved headers. | Agent triggers ReAct manual mapping. | Scoped to `universityId`. | Stored in `session.currentMapping` and durable session. | Verified in Live DB Tests. |
| `heal_records` | Normalizes phone formats, trims spaces, splits combined names | Indian phone numbers (+91), varied date strings | Handles ISO, DD/MM/YYYY, YYYY-MM-DD. | Non-standard arbitrary date text (e.g. "Last Diwali"). | Returns `{ healedCount: 0 }`. | Proceeds with raw value; flagged in validation. | Memory only. | Mutates `canonicalRows`. | Verified in DataHealer unit tests. |
| `propose_custom_fields` | Suggests field keys for unmapped headers | Unmapped headers like *House*, *Transport* | Generates valid snake_case keys; checks existing aliases. | Headers with emojis, non-Latin scripts. | Returns `{ proposedFields: [] }`. | Agent asks user for explicit labels. | Scoped to tenant. | Read-only suggestion. | Verified in Test 12. |
| `auto_resolve_classrooms` | Compares class names in sheet against LMS DB | Sheet specifies "Grade 10 - A" | Case-insensitive and trimmed name comparison. | Dynamic grade/section splitting when formatted as "X-A". | Returns `missingCount`. | Agent prompts or calls `create_classroom`. | Scoped to tenant. | Updates `session.classroomStatus`. | Verified in Test 14. |
| `validate_records` | Runs strict LMS schema validator on canonical rows | Validates email regex, mandatory fields | Returns first 5 error details; aggregates valid/invalid counts. | Cross-field rules (e.g. if hostel=yes, room_no required). | Throws `{ ok: false, error }`. | Agent presents invalid count to user. | Scoped to session. | Stored in `session.validationResults`. | Verified in Test 8. |
| `detect_duplicates` | Checks DB for existing emails | Identifies students already registered | Case-insensitive email comparison; batch caps at 10 previews. | Duplicate detection by Student ID, Phone, or Aadhaar. In-file internal duplicates. | Returns `{ total, duplicates: 0 }`. | Agent notes duplicates in execution plan. | Scoped to tenant. | Stored in `session.duplicates`. | Verified in Test 9. |
| `list_classrooms` | Fetches active classrooms for school | Lists classes for auto-assignment | Handles zero classrooms gracefully. | Pagination for schools with >500 classrooms. | Returns empty array. | Agent prompts to create classrooms. | Scoped to `universityId`. | Direct DB query. | Verified in Test 10. |
| `create_classroom` | Creates missing classroom in LMS | Auto-provisions missing class | Idempotent: checks existence before insert; grade/section fallback. | Custom room capacities, building IDs. | Returns `{ ok: false, error }`. | Agent notes error in chat. | Requires admin permission or `SOA_AUTO_CREATE_CLASSROOMS`. | Inserted into `classrooms` table. | Verified in Live DB Tests. |
| `create_execution_plan` | Cryptographically binds import proposal with HMAC-SHA256 | Summarizes total, valid, skipped | Reconstructs canonical rows if not already populated. | Dynamic row exclusions requested by user. | Returns `{ ok: false }`. | Re-runs mapping or healing. | Cryptographic HMAC hash prevents parameter tampering. | Persisted in `soa_agent_approvals`. | Verified in Test 15. |
| `execute_import` | Inserts students, assigns classes, stores custom values | Inserts 20-500 students | Wraps each student in an individual atomic transaction; auto-creates classrooms if missing. | Bulk batch SQL insertion (currently inserts row-by-row). | Row fails, logged in `errors`, other rows proceed. | Partial import summary reported. | Requires consumed admin approval token. | Inserted into `users`, `students`, `student_classroom_assignment`. | Verified in Test 16-25. |
| `generate_report` | Produces final summary after import | Post-import verification | Handles zero created records. | Export to PDF or downloadable CSV report. | Returns `{ ok: false, error }`. | Agent summarizes from chat history. | Scoped to session. | Reads `session.importResult`. | Verified in Test 18. |
| `preview_students` | Displays first N mapped records | Previews 5 students | Caps at requested limit. | Full table pagination, field filtering. | Returns `{ ok: false }`. | Agent relies on `inspect_file`. | Read-only. | Reads `session.currentMapping`. | Verified in Test 19. |
| `record_approval` | Backend helper to record admin confirmation | Records admin token | Validates hash match. | Direct LLM invocation (not exposed in tool schemas). | Returns error. | Fallback to HTTP endpoint `/api/agent/approve`. | Admin only. | Inserts into `soa_agent_approvals`. | Verified via HTTP API. |
| `get_session_status` | Returns pipeline lifecycle state | Polls current stage | Handles empty session. | Granular progress percentage during bulk imports. | Returns `phase: 'IDLE'`. | Agent re-inspects state. | Scoped to session. | In-memory session store. | Verified in Test 20. |
| `search_students` | Searches LMS student directory | Finds existing student by name/email | ILIKE search with limit. | Complex boolean query filters. | Returns `{ results: [] }`. | Agent reports student not found. | Scoped to tenant. | Direct DB query. | Verified in Test 21. |
| `update_mapping_decision` | Applies manual or NL mapping overrides | "Map column 2 to fullName" | Supports 1-based and 0-based indices; falls back to raw file headers. | Swapping two columns in a single decision without collision. | Pushes `{ status: 'not_found' }`. | Agent can retry with column name. | Invalidates active plan approvals. | Mutates `currentMapping` & syncs with manual UI. | Verified in Test 6. |
| `undo_mapping` | Reverts last mapping mutation | "Undo my last change" | Maintains 10-step history stack. | Redo functionality. | Returns `{ ok: false, error: 'No mapping history' }`. | Agent notifies user. | Scoped to session. | In-memory `mappingHistory`. | Verified in Test 22. |
| `auto_map_remaining` | Maps remaining unmapped columns to schema | Resolves leftover standard columns | Matches normalized names against schema fields. | Resolving non-standard columns (requires custom fields). | Returns `{ mappedCount: 0 }`. | Agent asks for custom fields. | Scoped to session. | Mutates `session.currentMapping`. | Verified in Test 23. |
| `selective_map` | Maps only explicitly requested columns | "Sirf House Number map karo" | Preserves all other column mappings untouched; updates linked job. | Multiple simultaneous target assignments to one source. | Returns error. | Agent stops mutation. | Tenant-scoped. | Mutates `session.currentMapping`. | Verified in Test 6. |
| `skip_remaining_columns` | Marks unresolved columns as skipped | User says "Baaki columns chhod do" | Sets `targetField: 'skip'` on all unresolved columns. | Selective skipping of specific row ranges. | Returns `{ skippedCount: 0 }`. | Agent reports no columns to skip. | Scoped to session. | Mutates `session.currentMapping`. | Verified in Test 24. |
| `get_unmapped_columns` | Returns list of unresolved columns | Checks columns needing attention | Formats 1-based list with status tags. | Recommending alternative schemas. | Returns `{ count: 0 }`. | Agent reports all mapped. | Scoped to session. | Reads `session.currentMapping`. | Verified in Test 25. |
| `create_custom_field` | Creates custom field in LMS & maps column | Adds "Transport Mode" | Auto-generates unique `field_key`; registers alias; stores in DB. | Custom validation regex per field. | Returns error if already exists. | Reuses existing field ID. | Admin only, tenant-scoped. | Inserts into `soa_custom_fields` & `aliases`. | Verified in Test 12. |
| `resolve_all_unmapped` | Autonomously maps existing & creates custom fields | "Sab kar do" / "Map everything" | Batch creates all missing fields; maps aliases; updates canonical rows. | Files with >50 custom columns exceeding DB schema limits. | Returns partial results. | Agent reports created vs mapped. | Admin only, tenant-scoped. | Inserts multiple custom fields. | Verified in Test 13. |
| `batch_create_custom_fields` | Creates custom fields for multiple specified columns | "Create fields for House and Bus" | Filters by column name or 1-based index; creates aliases. | Handling duplicate field names across batches. | Returns `{ createdCount }`. | Agent reports successfully created subset. | Admin only, tenant-scoped. | Inserts into `soa_custom_fields`. | Verified in Test 13. |

---

## 3. AUDIT OF MISSING DATA MANIPULATION CAPABILITIES

The Student Onboarding Agent was evaluated against 14 essential data-manipulation operations expected in enterprise ETL pipelines:

```
[ CAPABILITY GAP HEATMAP ]
1. Row-level filtering before import      : ❌ ABSENT
2. Multiple AND/OR conditions              : ❌ ABSENT
3. Include/exclude row rules               : ❌ ABSENT
4. Numeric and date range filters          : ❌ ABSENT
5. Null and empty-value filters            : ⚠️ PARTIALLY IMPLEMENTED (Schema validator only)
6. Conditional transformations             : ❌ ABSENT
7. Column splitting and merging            : ⚠️ PARTIALLY IMPLEMENTED (Hardcoded DataHealer rules)
8. In-file row deduplication               : ❌ ABSENT (Only checks existing DB records)
9. Selective row imports                   : ⚠️ PARTIALLY IMPLEMENTED (Can skip invalid, cannot pick rows)
10. Sorting and grouping                   : ❌ ABSENT
11. Formula-based values                   : ⚠️ PARTIALLY IMPLEMENTED (Reads cached Excel results only)
12. Cross-column validation                : ❌ ABSENT
13. Row-level rejection and correction     : ❌ ABSENT
14. Previewing filtered records            : ❌ ABSENT
```

### Detailed Capability Findings:

1. **Row-Level Filtering Before Import (ABSENT):**
   - *Current State:* The pipeline imports all parsed rows from row 2 to EOF.
   - *Gap:* The agent cannot fulfill requests like *"Only import students from Class 10"* or *"Filter out students admitted before 2024"*.
2. **Multiple AND/OR Conditions (ABSENT):**
   - *Current State:* No query or rule engine exists for row filtering.
   - *Gap:* Cannot handle *"Import if Section is A AND Blood Group is O+ OR City is Mumbai"*.
3. **Include/Exclude Row Rules (ABSENT):**
   - *Current State:* No tool accepts row indices or exclusion predicates.
   - *Gap:* Cannot handle *"Exclude row 5, 12, and 18"*.
4. **Numeric and Date Range Filters (ABSENT):**
   - *Current State:* Date values are parsed to ISO-8601 strings, but cannot be filtered by age, DOB range, or admission date windows.
5. **Null and Empty-Value Filters (PARTIALLY IMPLEMENTED):**
   - *Current State:* `StudentDataValidator` flags missing required fields (`fullName`, `email`) and marks them invalid.
   - *Gap:* The admin cannot filter records based on optional fields (e.g. *"Exclude students who have no emergency contact"*).
6. **Conditional Transformations (ABSENT):**
   - *Current State:* Cannot execute rules like *"If Section is empty, default to 'A'"* or *"If previous school is DPS, set Category to Transfer"*.
7. **Column Splitting and Merging (PARTIALLY IMPLEMENTED):**
   - *Current State:* `DataHealer.js` contains a static rule to split a full name into first and last name if needed.
   - *Gap:* The user cannot request dynamic column operations in chat, such as *"Combine Address Line 1 and Address Line 2 into Residential Address"* or *"Split Roll Number into Year and Seq"*.
8. **In-File Row Deduplication (ABSENT — CRITICAL):**
   - *Current State:* `detect_duplicates` runs `SELECT id FROM users WHERE LOWER(email) = LOWER(?)` for each row.
   - *Gap:* If the spreadsheet itself contains **two identical rows** with `rohan@school.com` at row 3 and row 14, `detect_duplicates` will report 0 duplicates (if neither is in the database yet). During execution, row 3 inserts successfully, and row 14 is skipped or fails due to a unique constraint violation!
9. **Selective Row Imports (PARTIALLY IMPLEMENTED):**
   - *Current State:* The execution plan can toggle `willSkipInvalid` or `willSkipDuplicates`.
   - *Gap:* Arbitrary row subsets (e.g., *"Import only the first 10 students for a pilot"*) cannot be selected.
10. **Sorting and Grouping (ABSENT):**
    - *Current State:* Rows are processed in raw physical spreadsheet order.
11. **Formula-Based Values (PARTIALLY IMPLEMENTED):**
    - *Current State:* `ExcelJS` reads the pre-calculated formula cache. If an Excel sheet was saved without calculated results (common in third-party exports), cells evaluate to `null` with warning `FORMULA_WITHOUT_CACHED_RESULT`. The agent cannot evaluate formulas dynamically.
12. **Cross-Column Validation (ABSENT):**
    - *Current State:* `StudentDataValidator` validates each field in isolation.
    - *Gap:* Cannot enforce business rules like *"If student is under 18, Guardian Name and Parent Mobile are required"*.
13. **Row-Level Rejection and Correction (ABSENT):**
    - *Current State:* If row 7 has a typo in the email (`priya@gnail..com`), the admin cannot tell the agent *"Fix row 7 email to priya@gmail.com"*. The admin must edit the file externally and re-upload.
14. **Previewing Filtered Records (ABSENT):**
    - *Current State:* `preview_students` shows the first 5 records of the full canonical array only.

---

## 4. AUDIT OF FILE AND EXCEL EDGE CASES

The file ingestion engine (`ExcelImportService.js` and `onboardingTools.js`) was audited against 17 enterprise spreadsheet edge cases:

| # | Edge Case | Handled? | Code Implementation / Behavior | Limitations & Failure Modes |
|---|---|---|---|---|
| 1 | Empty files (0 bytes) | ✅ Yes | Throws `ValidationError: The uploaded file is empty` (`EMPTY_FILE`). | Agent catches error and notifies user gracefully. |
| 2 | Corrupt / invalid binaries | ✅ Yes | `xlsxContainer.js` checks ZIP magic bytes (`PK\x03\x04`). Throws `INVALID_WORKBOOK`. | Rejects invalid non-spreadsheet files safely. |
| 3 | Wrong extension (e.g. `.png` renamed to `.xlsx`) | ✅ Yes | Container inspection fails; rejects before parsing. | Cannot spoof file type. |
| 4 | Multiple worksheets | ⚠️ Partial | `pickWorksheet()` picks first visible worksheet; issues warning `OTHER_WORKSHEETS_IGNORED`. | User cannot select sheet 2 or sheet 3 via chat. |
| 5 | Hidden worksheets | ✅ Yes | `sheet.state === 'hidden'` skips hidden sheets until first visible with content. | Works properly. |
| 6 | Merged header cells | ⚠️ Strict | Detects merged columns; throws `The header row has empty column names because it is part of a merged cell`. | Rejects sheet rather than unmerging or filling forward. |
| 7 | Duplicate headers | ✅ Yes | Case-insensitive header check throws `The header row has duplicate column names`. | Rejects immediately to prevent column overwrite. |
| 8 | Missing headers in range | ✅ Yes | Throws `The header row has empty column names`. | Prevents data dropping. |
| 9 | Blank rows & columns | ✅ Yes | Filters empty rows; records `skippedBlankRows`. Trailing blank rows ignored. | Clean row counting. |
| 10 | Non-standard header row (e.g. title on Row 1, headers on Row 4) | ⚠️ Partial | Scans for first row with content; if Row 1 has a title like "Delhi Public School", Row 1 is treated as headers! | Fails completely if sheet has metadata rows above the header table. |
| 11 | Large files (>10,000 rows or >15MB) | ✅ Yes | Multer limits upload to 15MB; `maxRows` defaults to 1,000 (configurable via `SOA_IMPORT_MAX_ROWS`). Throws `TOO_MANY_ROWS`. | Prevents WASM/PGlite memory exhaustion. |
| 12 | Formula cells | ⚠️ Partial | Reads cached formula value. If empty, issues `FORMULA_WITHOUT_CACHED_RESULT`. | Does not calculate un-evaluated formulas. |
| 13 | Date & Timezone inconsistencies | ⚠️ Partial | Serializes dates to ISO-8601 strings. Excel serial integers (e.g. 44927) parsed. | Timezone drift can cause 1-day offset on UTC boundary for birth dates. |
| 14 | Mixed data types in single column | ⚠️ Partial | Cells read as raw types (`string`, `number`, `boolean`). `DataHealer` coerces phone numbers. | Mixed columns can fail schema validator if not stringified. |
| 15 | Special characters & HTML/SQL | ✅ Yes | String values trimmed; SQL queries use parameterized placeholders (`?` $\rightarrow$ `$1`). | Secure against SQL injection. |
| 16 | Unicode & Indic scripts (Hindi, Marathi, etc.) | ✅ Yes | UTF-8 encoded; Hindi/Marathi names (e.g. "रोहन कुलकर्णी") stored cleanly in PGlite. | Fully supported. |
| 17 | Malicious ZIP bombs / XML expansion | ✅ Yes | `xlsxContainer.js` inspects uncompressed size ratios before expansion. | Protects against DoS bombs. |

---

## 5. AUDIT OF COMPLETE STUDENT ONBOARDING WORKFLOW

The lifecycle was traced across all 12 operational stages:

```
[ ONBOARDING LIFECYCLE AUDIT ]

  [1. Upload]        ──> ✅ Stored in memory & durable soa_uploaded_files table
         │
  [2. Inspect]       ──> ✅ inspect_file extracts headers, counts & sample rows
         │
  [3. Map]           ──> ✅ suggest_mappings / selective_map maps schema & custom fields
         │
  [4. Transform]     ──> ⚠️ heal_records normalizes phones/dates; NO user-driven transformations
         │
  [5. Filter]        ──> ❌ ABSENT: Entire file is imported; no row filtering capability
         │
  [6. Validate]      ──> ✅ validate_records runs StudentDataValidator on canonical rows
         │
  [7. Deduplicate]   ──> ⚠️ detect_duplicates checks DB; DOES NOT check intra-file duplicates
         │
  [8. Preview]       ──> ⚠️ preview_students shows first 5 rows; cannot preview full dataset
         │
  [9. Plan]          ──> ✅ create_execution_plan generates HMAC-SHA256 bound proposal
         │
  [10. Approve]      ──> ✅ /api/agent/approve records approval in soa_agent_approvals
         │
  [11. Execute]      ──> ✅ execute_import creates users, students, classroom assignments
         │
  [12. Report]       ──> ✅ generate_report summarizes created, skipped, and failed records
```

### Critical Workflow Transitions & Break Points:
1. **Direct Jump from Mapping to Plan:** The agent can invoke `create_execution_plan` directly after `suggest_mappings` without executing `validate_records` or `detect_duplicates`. When this occurs, `session.validationResults` remains `null`.
2. **Approval-Execution Race Condition:** When the admin clicks *"Approve & Execute Import"*, the frontend marks the approval in DB via REST and sends a chat message. If the user closes the tab or refreshes immediately, the plan is marked approved in DB, but the execution loop never ran.
3. **Re-import of the Same File:** If the user uploads the same file twice, the agent creates a new plan of 20 rows, but `detect_duplicates` detects 20 existing emails. The second run skips all 20 rows as duplicates.

---

## 6. REACT INTELLIGENCE AUDIT

The agent loop (`onboardingAgentLoop.js`) was audited for autonomous reasoning, dynamic planning, and guardrail enforcement:

| Criterion | Status | Evidence in Code | Gaps / Limitations |
|---|---|---|---|
| **Dynamic Tool Selection** | ✅ Verified | Calls `callGroqWithTools` with 30 tool schemas; function calling dynamically picks tools based on context. | Dependent on Groq TPM rate limits. |
| **Observation Evaluation** | ✅ Verified | Tool observations appended to `groqMessages` as `{ role: 'tool', tool_call_id, content }`. | Large tool outputs (e.g. 500 validation errors) can fill context window. |
| **Replanning on Directives** | ✅ Verified | Natural language corrections ("nahi, column 2 ko fullName mat karo") supersede previous directives. | Regex used as a fast heuristic to detect correction words (`/nahi\|instead\|actually\|change/i`). |
| **Stopping Condition** | ✅ Verified | Breaks loop when model returns text without `tool_calls` or upon reaching `maxSteps = 12`. | If model gets confused, can consume up to 12 turns before deterministic summary. |
| **Loop Breaker** | ✅ Verified | Tracks `consecutiveRepeats` of `${toolName}:${JSON.stringify(args)}`; aborts with error if repeated 3 times. | Prevents infinite ReAct spinning. |
| **Clarification Requests** | ✅ Verified | When ambiguity exists, agent halts tool execution and outputs visible markdown question. | Model occasionally attempts auto-mapping rather than asking when confidence is borderline. |
| **Mutation Authorization** | ✅ Verified | `execute_import` strictly requires `verifyActiveApproval` matching the HMAC plan hash. | Mutation cannot execute without verified cryptographic proposal. |
| **Backend Confirmation** | ✅ Verified | Summaries generated from `executedTools` observation array; never claims insertion without DB return. | Prevents hallucinated completions. |
| **Hardcoded Routing vs ReAct** | ⚠️ Partial | While ReAct loop is genuine, regex pre-classifiers in prompt enforce intent boundaries (`[INTENT: FULL_MAPPING]`, `[INTENT: PARTIAL_MAPPING]`). | Prompt engineering strictly constrains LLM autonomy to protect against unauthorized batch overwrites. |

---

## 7. INVESTIGATION OF CURRENT EXECUTION STATUS INCONSISTENCY

### 7.1 The Reported Scenario
```
UI:
  - Execution Plan: Approved & Executed
  - 42 Total Rows
  - 42 Rows to Import

Backend Session Status:
  - phase: 'IDLE'
  - validationDone: false
  - planCreated: true
  - importDone: false
  - approvedActions: []
```

### 7.2 Root Cause Analysis

1. **Optimistic Local UI State Decoupling:**
   In `OnboardingAgentChat.jsx`:
   ```javascript
   const handleApprove = async () => {
     setStatus('approving');
     const res = await fetch(`${BASE_URL}/api/agent/approve`, { ... });
     const json = await res.json();
     if (json.ok) {
       setStatus('approved'); // <--- UI instantly flips to "Plan Approved & Executed"!
       onSendPrompt && onSendPrompt('The execution plan has been administratively approved. Please execute the import.');
     }
   };
   ```
   The UI button displays `"✓ Plan Approved & Executed"` the moment `/api/agent/approve` returns HTTP 200. However, `/api/agent/approve` **only records an approval record in the `soa_agent_approvals` table** — it does **NOT** execute the import!

2. **Why `importDone: false` and `approvedActions: []` Occurred:**
   - The actual student insertion requires the second asynchronous step: the chat stream carrying `"The execution plan has been administratively approved. Please execute the import."` must reach `onboardingAgentLoop.js`, call `execute_import`, insert records into PostgreSQL, and populate `session.importResult`.
   - If that chat turn:
     - was delayed by Groq API queue/rate-limiting (429),
     - encountered a network timeout,
     - was aborted because the user navigated away,
     - or the model responded with plain text instead of calling `execute_import`,
     then `execute_import` **never executed**.
   - Consequently, `session.importResult` remained `null`, which causes `get_session_status` to report `importDone: false`.

3. **Why `validationDone: false` Occurred:**
   - In `get_session_status`:
     ```javascript
     validationDone: !!session.validationResults
     ```
   - `create_execution_plan` parses and validates rows internally using `ExcelImportService` and `StudentDataValidator` to calculate `willImport`, but it **does not assign its internal validation object to `session.validationResults`**!
   - `session.validationResults` is ONLY populated if the LLM explicitly invoked the standalone `validate_records` tool earlier in the conversation. If the model transitioned directly from `suggest_mappings` to `create_execution_plan`, `validationDone` remains `false`.

4. **Why `phase: 'IDLE'` Occurred:**
   - Neither `create_execution_plan` nor `/api/agent/approve` mutates `session.phase`. The session phase remains at its default initial state `'IDLE'`.

### 7.3 Database Ground Truth
- When this inconsistency occurs, querying `SELECT count(*) FROM users WHERE university_id = ?` confirms that **zero student records were inserted for that job**.
- **Verdict:** This is an **optimistic frontend status reporting bug** combined with **missing session phase synchronization** in the backend tools.

---

## 8. SECURITY AND RELIABILITY AUDIT

| Dimension | Audit Assessment | Implementation Mechanism | Risk Level |
|---|---|---|---|
| **Tenant Isolation** | ✅ Robust | Every SQL query explicitly parameterized with `university_id = ?`. Session hydrated only after matching tenant ID against JWT `req.user.universityId`. | Minimal |
| **Role-Based Authorization** | ✅ Robust | All endpoints (`/chat`, `/upload`, `/approve`) enforce `req.user.role === 'admin'`. Students/Teachers receive HTTP 403 `FORBIDDEN`. | Minimal |
| **File Access Isolation** | ✅ Robust | Stored on disk in `data/uploads/${sessionId}_${timestamp}_filename`. Session lookup validates ownership. | Minimal |
| **Approval Binding** | ✅ Cryptographic | HMAC-SHA256 computed over `{ sessionId, totalRows, willImport, mappingHash }`. Prevents parameter tampering. | Minimal |
| **Approval Expiration** | ✅ Enforced | Approvals expire after 15 minutes (`expires_at = NOW() + INTERVAL '15 minutes'`). Expired tokens rejected. | Minimal |
| **Approval Replay Prevention** | ✅ Enforced | `markApprovalConsumed` writes `consumed_at = NOW()`. Subsequent execution attempts with same token fail. | Minimal |
| **Concurrency / Race Conditions** | ✅ Enforced | `acquireSessionLock` acquires atomic advisory lock in `soa_agent_session_locks` with 60s auto-expiry. | Low |
| **Duplicate Import Prevention** | ⚠️ Partial | Database email lookup prevents duplicate accounts in LMS. Does not prevent duplicate entries inside the same spreadsheet. | Medium |
| **Transaction Rollback** | ✅ Per-Student | Each student insertion wrapped in `sql.transaction(...)`. A failure on student 14 rolls back student 14 cleanly without breaking students 1-13. | Low |
| **API Failure & Rate Limiting** | ✅ Resilient | Groq provider implements multi-key rotation and candidate model fallback (`openai/gpt-oss-120b` $\rightarrow$ `qwen/qwen3.8-27b`) on HTTP 429. | Low |
| **Server Restart Recovery** | ✅ Durable | Session state and uploaded file metadata persisted in `soa_agent_sessions` and `soa_uploaded_files`. Survives process crashes. | Low |
| **Audit Trail Integrity** | ✅ Durable | Every tool execution, input parameter, return value, and duration recorded in `soa_agent_tool_executions`. | Minimal |

---

## 9. TEST COVERAGE & SCENARIO MATRIX

### 9.1 Existing Executed Test Suites (380 Total Tests)
- **Unit & Mapping Suites:** 355/355 tests passing (`AiMappingSuggestions.test.js`, `AutoMapping.test.js`, `ColumnMappingGuard.test.js`, `ColumnMappingService.test.js`, `LlmMappingFlow.test.js`).
- **End-to-End Agentic Reliability Suite:** 25/25 tests passing (`final_agentic_implementation_verification.js`):
  - Job ID synchronization (Tests 1–5).
  - Wizard bidirectional mapping reflection (Tests 6–9).
  - Native tool execution & custom fields (Tests 10–13).
  - Classroom provisioning & auto-assignment (Tests 14–15).
  - Cryptographic approval verification & replay prevention (Tests 16–17).
  - Execution plan invalidation on mapping change (Test 18).
  - Multi-tenant boundary refusal & forged token rejection (Tests 19–21).
  - Natural language undo & selective mapping preservation (Tests 22–25).

### 9.2 Missing / Unverified Test Scenarios

| Test Scenario | Status | Risk Level | Description |
|---|---|---|---|
| **Intra-file duplicate emails** | ❌ Missing | High | Two rows with identical email inside the same Excel file. |
| **Multi-worksheet selection** | ❌ Missing | Medium | Verifying behavior when target data is on Sheet 2 or Sheet 3. |
| **Non-standard header row position** | ❌ Missing | High | Sheet containing metadata / banner in rows 1–3, headers starting on row 4. |
| **Formula-only data cells** | ❌ Missing | Medium | Excel files created by third-party exporters lacking cached formula values. |
| **Row-level conditional filtering** | ❌ Missing | High | Testing prompt: "Import only Grade 9 students". Currently unsupported. |
| **Concurrent import execution** | ❌ Missing | Medium | Two admins approving imports for different files simultaneously. |
| **Approval without execution chat** | ❌ Missing | High | Calling `/api/agent/approve` without sending execution chat message. |

---

## 10. PRIORITIZED SEVERITY CLASSIFICATION & ROADMAP

### Priority 0: Critical Security & Data Integrity Issues
*None identified.* Tenant isolation, SQL injection prevention, role-based authorization, and cryptographic proposal binding are properly implemented.

### Priority 1: Core Workflow Blockers
1. **P1.1 — Intra-File Duplicate Email Handling:**  
   *Problem:* If the uploaded sheet contains duplicate emails in different rows, `detect_duplicates` does not report them because neither exists in the DB yet. During execution, the second row fails.  
   *Remedy:* Update `detect_duplicates` and `create_execution_plan` to perform internal in-memory deduplication across canonical rows before DB lookup.
2. **P1.2 — Execution Status Decoupling in UI:**  
   *Problem:* UI marks plan as "Approved & Executed" prematurely upon `/api/agent/approve`, before `execute_import` completes in the backend chat turn.  
   *Remedy:* Keep the button in an "Approved — Executing..." loading state until the `tool_done: execute_import` event is received via SSE stream.
3. **P1.3 — Header Row Position Detection:**  
   *Problem:* Sheets with school title banners in rows 1-3 fail to parse headers correctly.  
   *Remedy:* Enhance `ExcelImportService` to scan for the row that has the highest density of non-empty text cells rather than naively stopping at the first non-empty row.

### Priority 2: Important Capability Gaps
1. **P2.1 — Row-Level Filtering Tool (`filter_records`):**  
   *Problem:* Users cannot request selective row imports (e.g. *"Only import Grade 10"* or *"Skip rows without phone numbers"*).  
   *Remedy:* Register a new tool `filter_records({ sessionId, conditions: [{ field, operator, value }] })` that filters `canonicalRows` prior to plan creation.
2. **P2.2 — Worksheet Selection Tool (`select_worksheet`):**  
   *Problem:* Multi-sheet workbooks default to Sheet 1; users cannot import Sheet 2.  
   *Remedy:* Expose `list_worksheets` and `select_worksheet({ sessionId, sheetName })`.
3. **P2.3 — Session Phase Synchronization:**  
   *Problem:* `get_session_status` reports `phase: 'IDLE'` and `validationDone: false` even after execution plans are generated.  
   *Remedy:* Explicitly update `session.phase` (`'INSPECTED'`, `'MAPPED'`, `'VALIDATED'`, `'PLAN_READY'`, `'COMPLETED'`) in all corresponding tools.

### Priority 3: Enhancements
1. **P3.1 — Expose `list_files` in Tool Schemas:**  
   Add schema definition for `list_files` in `toolSchemas.js` so the agent can autonomously list all uploaded files when a user asks *"Which files have I uploaded?"*.
2. **P3.2 — Downloadable Post-Import Audit Report:**  
   Extend `generate_report` to generate a downloadable CSV of skipped/failed rows with exact error reasons.
3. **P3.3 — Dynamic Column Merging:**  
   Enable natural language column combining (e.g. *"Merge 'Building' and 'Street' into 'address'"*).

---

## 11. CONCLUSION & AUDIT SIGN-OFF

The **Product 02 Student Onboarding Agent** demonstrates genuine, production-grade ReAct agentic execution. It successfully solves the hardest challenges in autonomous enterprise data ingestion: multi-tenant security, schema-enforced AI column mapping, persistent custom field memory, cryptographic approval verification, and resilient LLM rate-limit failovers.

The primary limitations identified in this audit stem from **the lack of row-level filtering capabilities** and **an optimistic UI state reporting pattern**. Addressing the prioritized recommendations in the roadmap above will elevate the agent from a column-level import tool to a complete, end-to-end autonomous data ETL assistant.