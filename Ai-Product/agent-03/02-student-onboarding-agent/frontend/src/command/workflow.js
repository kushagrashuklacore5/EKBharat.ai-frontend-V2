/*
 * The nine stages of an import and what the assistant says, derived ONLY from real
 * application state: the server's review (GET/POST /api/onboarding/imports...), the
 * page's in-flight request ("busy") and the execution result. Nothing here is timed
 * or simulated: a stage is "done" only when the server says so.
 *
 * Node states: pending | active | waiting | done | warning | failed | skipped
 * Assistant moods: idle | received | receiving | analysing | thinking | processing | waiting | warning | success
 */

export const NODES = [
  { id: "file", title: "File Intelligence" },
  { id: "mapping", title: "Column Mapping" },
  { id: "validation", title: "Data Validation" },
  { id: "duplicates", title: "Duplicate Detection" },
  { id: "classrooms", title: "Classroom Preparation" },
  { id: "plan", title: "Secure Execution Plan" },
  { id: "approval", title: "Human Approval" },
  { id: "execution", title: "Secure Execution" },
  { id: "report", title: "Onboarding Report" },
];

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Unique row numbers among issues matching a predicate. */
export function rowsWhere(issues, pred) {
  return [...new Set((issues || []).filter(pred).map((i) => i.rowNumber).filter((r) => r !== null && r !== undefined))];
}

/** Facts the scenes and the assistant share, all read from the review/result. */
export function importFacts(review, result) {
  if (!review) return null;
  const columns = review.columns || [];
  const issues = review.issues || [];
  const rows = review.summary?.rows || {};
  const mapped = columns.filter((c) => c.status === "mapped");
  const ignored = columns.filter((c) => c.status === "unmapped" && c.decidedBy === "human");
  const needs = columns.filter((c) => c.blocking);
  const targets = new Set(mapped.map((c) => c.targetField));
  const dupRows = rowsWhere(issues, (i) => i.category === "duplicate");
  const invalidRows = rowsWhere(issues, (i) => i.blocking && i.rowNumber != null && i.category !== "duplicate");
  const healedRows = rowsWhere(issues, (i) => i.category === "representation");
  return {
    columns,
    issues,
    mapped,
    ignored,
    needs,
    total: rows.total ?? review.file?.rowCount ?? 0,
    valid: rows.valid,
    invalid: rows.invalid,
    validated: rows.valid !== null && rows.valid !== undefined,
    dupRows,
    invalidRows,
    healedRows,
    healCount: issues.filter((i) => i.category === "representation").length,
    hasClass: targets.has("className"),
    hasSection: targets.has("section"),
    blocking: review.summary?.blockingIssues ?? 0,
    warnings: review.summary?.nonBlockingIssues ?? 0,
    customFields: review.customFields || [],
    missing: review.missingRequiredFields || [],
    failed: review.state === "failed",
    ready: review.approvalReady === true,
    approved: review.state === "approved",
    totals: result?.totals || null,
  };
}

/**
 * @param {{ review: object|null, busy: string, result: object|null, file: File|null, uploadPct: number|null, codeText: (c:string)=>string }} s
 */
export function deriveWorkflow({ review, busy, result, file, uploadPct, codeText }) {
  const node = {};
  for (const n of NODES) node[n.id] = { state: "pending", detail: "" };
  const f = importFacts(review, result);

  // 1 · file
  if (busy === "upload") node.file = { state: "active", detail: uploadPct !== null && uploadPct < 100 ? `Uploading ${uploadPct}%` : "Reading the workbook" };
  else if (f?.failed) node.file = { state: "failed", detail: codeText(review.error?.code) };
  else if (review) node.file = { state: "done", detail: `${plural(review.file?.rowCount ?? 0, "row")} · ${plural(review.file?.columnCount ?? f.columns.length, "column")}` };
  else if (file) node.file = { state: "waiting", detail: "Ready to analyse" };

  if (f && !f.failed) {
    // 2 · mapping
    if (busy === "decisions") node.mapping = { state: "active", detail: "Applying your decisions" };
    else if (f.needs.length) node.mapping = { state: "warning", detail: `${plural(f.needs.length, "column")} need a decision` };
    else node.mapping = { state: "done", detail: `${f.mapped.length} mapped${f.ignored.length ? ` · ${f.ignored.length} left out` : ""}` };

    // 3 · validation
    if (busy === "validate") node.validation = { state: "active", detail: "Checking every row" };
    else if (!f.validated) node.validation = { state: "pending", detail: "Waits for the mapping" };
    else if (f.invalid > 0) node.validation = { state: "warning", detail: `${f.valid} valid · ${f.invalid} need fixing` };
    else node.validation = { state: "done", detail: `${plural(f.valid, "valid row")}` };

    // 4 · duplicates (inside the file; existing accounts are checked again when the import runs)
    if (!f.validated) node.duplicates = { state: "pending", detail: "Waits for validation" };
    else if (f.dupRows.length) node.duplicates = { state: "warning", detail: `${plural(f.dupRows.length, "row")} share an email` };
    else node.duplicates = { state: "done", detail: "No repeated emails" };

    // 5 · classrooms
    if (f.totals) {
      const off = (f.totals.classroomNotFound || 0) + (f.totals.classroomAmbiguous || 0);
      node.classrooms = { state: off ? "warning" : "done", detail: `${f.totals.assigned || 0} placed${off ? ` · ${off} not placed` : ""}` };
    } else if (f.hasClass && f.hasSection) node.classrooms = { state: "done", detail: "Class & section mapped" };
    else if (f.hasClass || f.hasSection) node.classrooms = { state: "warning", detail: f.hasClass ? "Section column missing" : "Class column missing" };
    else node.classrooms = { state: "skipped", detail: "No class column in file" };

    // 6 · plan
    if (f.approved) node.plan = { state: "done", detail: `Locked · ${plural(review.approval?.rowCount ?? f.total, "row")}` };
    else if (f.ready) node.plan = { state: "done", detail: `Ready · ${plural(f.total, "row")}` };
    else node.plan = { state: "pending", detail: f.blocking ? `${plural(f.blocking, "blocking issue")}` : "Waits for checks" };

    // 7 · approval
    if (busy === "approve") node.approval = { state: "active", detail: "Recording approval" };
    else if (f.approved) node.approval = { state: "done", detail: review.approval?.approvedAt ? `Approved ${new Date(review.approval.approvedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Approved" };
    else if (f.ready) node.approval = { state: "waiting", detail: "Awaiting your decision" };

    // 8 · execution
    if (busy === "execute") node.execution = { state: "active", detail: "Creating accounts" };
    else if (result) node.execution = { state: f.totals?.failed ? "warning" : "done", detail: `${f.totals?.created ?? 0} created${f.totals?.failed ? ` · ${f.totals.failed} failed` : ""}` };
    else if (f.approved) node.execution = { state: "waiting", detail: "Ready to run" };

    // 9 · report
    if (result) node.report = { state: "done", detail: result.status === "completed" ? "Completed" : "Completed with issues" };
  }

  return { nodes: NODES.map((n) => ({ ...n, ...node[n.id] })), facts: f, ...assistant({ review, busy, result, file, uploadPct, f, codeText }) };
}

/** The assistant's mood and words for the current real state. */
function assistant({ review, busy, result, file, uploadPct, f, codeText }) {
  if (busy === "upload") {
    if (uploadPct !== null && uploadPct < 100) return { mood: "receiving", message: `Receiving ${file?.name || "your spreadsheet"}… ${uploadPct}%` };
    return { mood: "analysing", message: "Your admission spreadsheet has arrived. Let me understand its structure." };
  }
  if (busy === "execute") return { mood: "processing", message: "Creating student accounts and placing them in their classrooms. Rows that already exist are never duplicated." };
  if (busy === "approve") return { mood: "processing", message: "Recording your approval and locking the plan." };
  if (busy === "decisions" || busy === "validate") return { mood: "thinking", message: "Checking records for inconsistencies." };

  if (!review) {
    if (file) return { mood: "received", message: `I have “${file.name}”. Send it in and I’ll read its structure.` };
    return { mood: "idle", message: "Drop your admission spreadsheet into the portal. I’ll map it, check every record and prepare a plan for your approval." };
  }
  if (f.failed) return { mood: "warning", message: `I couldn’t read this file: ${codeText(review.error?.code)}. Fix it and upload it again.` };
  if (result) {
    const t = f.totals || {};
    if (t.failed) return { mood: "warning", message: `Import finished: ${t.created ?? 0} created, ${t.failed} could not be created. The report below shows why.` };
    return { mood: "success", message: `Onboarding complete. ${t.created ?? 0} new student${t.created === 1 ? "" : "s"} created${t.alreadyCreated ? `, ${t.alreadyCreated} already existed` : ""}. Welcome them aboard.` };
  }
  if (f.approved) return { mood: "waiting", message: "Approved and locked. Run the import when you’re ready." };
  if (f.ready) return { mood: "waiting", message: "Your execution plan is ready. Please review before proceeding." };
  if (f.needs.length) return { mood: "warning", message: `I identified ${f.mapped.length} of ${f.columns.length} columns. ${f.needs.length === 1 ? "One column needs" : `${f.needs.length} columns need`} your decision before I can validate.` };
  if (f.validated && (f.invalid > 0 || f.dupRows.length)) return { mood: "warning", message: "I found some records that require your attention." };
  if (f.missing?.length) return { mood: "warning", message: "A required field has no column yet." };
  return { mood: "thinking", message: "I have identified the student information fields." };
}
