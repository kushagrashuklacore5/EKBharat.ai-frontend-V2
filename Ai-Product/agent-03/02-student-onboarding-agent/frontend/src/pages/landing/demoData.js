/*
 * FICTIONAL SAMPLE DATA for the public landing page.
 * Used only by the in-browser simulation; never sent to the API or database.
 * Field names (fullName, dob, className, …) are the product's real canonical
 * fields from config/studentSchema.json.
 */

export const SAMPLE_FILE = { name: "admissions_2026_term1.xlsx", rows: 8, size: "18 KB" };

/** kind: std = maps to an LMS field · custom = becomes a custom field · unmapped = left out */
export const COLUMNS = [
  { h: "Child Full Name", to: "fullName", kind: "std", type: "text", how: "Mapping hint: “Full Name”" },
  { h: "DOB", to: "dob", kind: "std", type: "date", how: "Exact header match" },
  { h: "Std", to: "className", kind: "std", type: "grade", how: "Mapping hint: “Std”" },
  { h: "Div", to: "section", kind: "std", type: "section", how: "Mapping hint: “Div”" },
  { h: "Blood Type", to: "bloodGroup", kind: "std", type: "blood group", how: "Mapping hint: “Blood Type”" },
  { h: "Parent Mobile", to: "phone", kind: "std", type: "phone", how: "AI suggestion · accepted by mapping guard" },
  { h: "E-mail ID", to: "email", kind: "std", type: "email", how: "AI suggestion · accepted by mapping guard" },
  { h: "House", to: "custom:house", kind: "custom", type: "text", how: "No LMS field — proposed as a custom field" },
  { h: "Remarks", to: null, kind: "unmapped", type: "free text", how: "No safe match — left unmapped for review" },
];

/**
 * status: ok | invalid | duplicate
 * healed: column index → normalised value
 */
export const ROWS = [
  { cells: ["Aarav Sharma", "12/04/2013", "7", "A", "B+", "98765 43210", "aarav.sharma@example.edu", "Tagore", ""], healed: { 1: "2013-04-12", 5: "9876543210" }, status: "ok" },
  { cells: ["Riya Iyer", "2013-09-21", "7", "B", "O+", "+91 91234-56789", "riya.iyer@example.edu", "Raman", "Bus route 4"], healed: { 5: "9123456789" }, status: "ok" },
  { cells: ["Kabir Mehta", "03/01/2012", "8", "A", "A-", "9988776655", "kabir.mehta@example", "Bose", ""], healed: { 1: "2012-01-03" }, status: "invalid", issue: "Email “kabir.mehta@example” has no valid domain" },
  { cells: ["Ananya Gupta", "15/07/2012", "8", "B", "AB+", "9012345678", "ananya.gupta@example.edu", "Tagore", ""], healed: { 1: "2012-07-15" }, status: "ok", newClass: true },
  { cells: ["Vihaan Reddy", "28/02/2013", "7", "A", "O-", "9123456780", "vihaan.reddy@example.edu", "Raman", ""], healed: { 1: "2013-02-28" }, status: "duplicate", issue: "Already enrolled (existing account)" },
  { cells: ["Saanvi Nair", "09/11/2012", "8", "A", "B-", "0934 567 8901", "saanvi.nair@example.edu", "Bose", "Transferred"], healed: { 1: "2012-11-09", 5: "9345678901" }, status: "ok" },
  { cells: ["Arjun Singh", "30/06/2013", "7", "B", "A+", "9871203456", "arjun.singh@example.edu", "Raman", ""], healed: { 1: "2013-06-30" }, status: "ok" },
  { cells: ["Meera Pillai", "17/10/2012", "8", "B", "O+", "9765432109", "meera.pillai@example.edu", "Tagore", ""], healed: { 1: "2012-10-17" }, status: "ok", newClass: true },
];

/** the existing LMS record the duplicate collides with (fictional) */
export const EXISTING_RECORD = { fullName: "Vihaan Reddy", email: "vihaan.reddy@example.edu", className: "7-A", enrolled: "Term 3, 2025" };

export const EXISTING_CLASSES = ["6-A", "6-B", "7-A", "7-B", "8-A"];
export const NEW_CLASSES = ["8-B"];

export const counts = () => {
  const invalid = ROWS.filter((r) => r.status === "invalid").length;
  const duplicate = ROWS.filter((r) => r.status === "duplicate").length;
  const healed = ROWS.reduce((n, r) => n + Object.keys(r.healed || {}).length, 0);
  return { total: ROWS.length, invalid, duplicate, healed, willImport: ROWS.length - invalid - duplicate };
};

/** The plan payload the simulation fingerprints (mirrors the fields the real plan hash covers). */
export const planPayload = () =>
  JSON.stringify({
    willImport: counts().willImport,
    rows: ROWS.filter((r) => r.status === "ok").map((r) => ({
      email: r.cells[6],
      fullName: r.cells[0],
      classroom: `${r.cells[2]}-${r.cells[3]}`,
      custom: [`custom:house:${r.cells[7]}`],
    })),
    mappings: COLUMNS.filter((c) => c.to).map((c) => ({ source: c.h, target: c.to })),
  });

export async function sha256Hex(text) {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return "";
  }
}
