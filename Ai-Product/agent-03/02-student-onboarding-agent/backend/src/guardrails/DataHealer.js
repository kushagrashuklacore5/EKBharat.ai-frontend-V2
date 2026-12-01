'use strict';

/**
 * Local DataHealer fallback for standalone Student Onboarding Agent.
 * Normalizes canonical row values (strings, emails, phone numbers, dates, names)
 * and records an auditable healLog.
 */
class DataHealer {
  static healRows(rows = []) {
    const healLog = [];
    const cleanedRows = (Array.isArray(rows) ? rows : []).map((row) => {
      if (!row || typeof row !== 'object' || !row.values || typeof row.values !== 'object') {
        return row;
      }

      const values = { ...row.values };
      const rowNum = row.rowNumber ?? null;

      // Trim strings & stringify mixed primitive types
      for (const [key, raw] of Object.entries(values)) {
        if (raw === null || raw === undefined) continue;
        if (typeof raw === 'number' || typeof raw === 'boolean') {
          const str = String(raw).trim();
          if (str !== raw) {
            values[key] = str;
            healLog.push({ rowNumber: rowNum, field: key, from: raw, to: str, reason: 'Normalized value to text' });
          }
        } else if (typeof raw === 'string') {
          const trimmed = raw.trim().replace(/\s+/g, ' ');
          if (trimmed !== raw) {
            values[key] = trimmed;
            healLog.push({ rowNumber: rowNum, field: key, from: raw, to: trimmed, reason: 'Trimmed excess whitespace' });
          }
        }
      }

      // Normalize email casing & spaces
      if (typeof values.email === 'string' && values.email) {
        const cleanEmail = values.email.replace(/\s+/g, '').toLowerCase();
        if (cleanEmail !== values.email) {
          healLog.push({ rowNumber: rowNum, field: 'email', from: values.email, to: cleanEmail, reason: 'Normalized email format' });
          values.email = cleanEmail;
        }
      }

      // Normalize phone fields (coerce scientific/punctuation noise, keep digits & optional leading +)
      for (const phoneKey of ['phone', 'parentPhone', 'guardianPhone', 'emergencyContact']) {
        if (values[phoneKey] != null && String(values[phoneKey]).trim() !== '') {
          const orig = String(values[phoneKey]);
          let cleaned = orig.trim().replace(/[\s\-().]/g, '');
          if (/^0\d{10}$/.test(cleaned)) {
            cleaned = cleaned.slice(1);
          }
          if (cleaned !== orig) {
            healLog.push({ rowNumber: rowNum, field: phoneKey, from: orig, to: cleaned, reason: 'Normalized phone separators' });
            values[phoneKey] = cleaned;
          }
        }
      }

      // Normalize ISO timestamps like 2010-04-03T00:00:00.000Z -> YYYY-MM-DD
      for (const dateKey of ['dob', 'admissionDate']) {
        if (typeof values[dateKey] === 'string') {
          const isoMatch = /^(\d{4}-\d{2}-\d{2})T00:00:00(?:\.000)?Z$/i.exec(values[dateKey]);
          if (isoMatch) {
            healLog.push({ rowNumber: rowNum, field: dateKey, from: values[dateKey], to: isoMatch[1], reason: 'Stripped midnight UTC timestamp' });
            values[dateKey] = isoMatch[1];
          }
        }
      }

      return { ...row, values };
    });

    return { cleanedRows, healLog };
  }
}

module.exports = { DataHealer };
