/*
 * Imports run from THIS browser. The server keeps no import-history endpoint, so the
 * dashboard shows only what this browser actually did, and says so. Real values only:
 * file name, the server's job state and row count, and the execution totals.
 */
const KEY = "soa_cc_import_history";

export function readHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function recordImport({ jobId, fileName, state, rows, totals }) {
  if (!jobId) return;
  try {
    const list = readHistory();
    const prev = list.find((x) => x.jobId === jobId);
    const entry = { ...(prev || { startedAt: new Date().toISOString() }), jobId, fileName, state, rows, totals: totals || prev?.totals || null, updatedAt: new Date().toISOString() };
    const next = [entry, ...list.filter((x) => x.jobId !== jobId)].slice(0, 20);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: history is optional */
  }
}
