/**
 * Writes the demo spreadsheets to samples/:
 *   students-template-format.xlsx  headers exactly as the import template -> maps WITHOUT any AI key
 *   students-messy.xlsx            abbreviated / misspelled headers (the module's own test fixture) -> shows AI column mapping
 *   student-import-template.xlsx   the empty official template (same file the UI's "Download template" gives)
 * All names, emails and phone numbers are made up (example.com / school.example).
 */
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { loadStudentSchema } = require('../src/validation/studentSchema');
const { buildImportTemplate, templateHeaders, TEMPLATE_FILE_NAME } = require('../src/import/ImportTemplate');
const { buildMessyWorkbook } = require('../test/fixtures/messyStudentWorkbook');

const OUT = path.resolve(__dirname, '../../samples');

const PEOPLE = [
  ['Ananya Iyer', 'ananya.iyer@example.com', '8', 'A', 'Suresh Iyer', '9800000001', '2012-03-11'],
  ['Arjun Malhotra', 'arjun.malhotra@example.com', '8', 'A', 'Vikram Malhotra', '9800000002', '2012-07-25'],
  ['Fatima Sheikh', 'fatima.sheikh@example.com', '8', 'B', 'Imran Sheikh', '9800000003', '2012-01-09'],
  ['Ishita Banerjee', 'ishita.banerjee@example.com', '9', 'A', 'Sourav Banerjee', '9800000004', '2011-10-30'],
  ['Karan Mehra', 'karan.mehra@example.com', '9', 'A', 'Deepak Mehra', '9800000005', '2011-05-17'],
  ['Lakshmi Reddy', 'lakshmi.reddy@example.com', '10', 'A', 'Ravi Reddy', '9800000006', '2010-12-02'],
];

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const schema = loadStudentSchema();

  // 1. Official empty template
  const template = await buildImportTemplate(schema);
  fs.writeFileSync(path.join(OUT, TEMPLATE_FILE_NAME), Buffer.from(template));

  // 2. Template-format sheet with rows (no AI needed)
  const headers = templateHeaders(schema).map((c) => c.header);
  const byField = Object.fromEntries(templateHeaders(schema).map((c, i) => [c.field, i]));
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Students');
  ws.addRow(headers);
  for (const [name, email, grade, section, parent, phone, dob] of PEOPLE) {
    const row = new Array(headers.length).fill('');
    const put = (field, value) => { if (byField[field] !== undefined) row[byField[field]] = value; };
    put('fullName', name); put('email', email); put('className', grade); put('section', section);
    put('parentName', parent); put('phone', phone); put('dateOfBirth', dob);
    ws.addRow(row);
  }
  fs.writeFileSync(path.join(OUT, 'students-template-format.xlsx'), Buffer.from(await wb.xlsx.writeBuffer()));

  // 3. Messy sheet (the module's own test fixture)
  fs.writeFileSync(path.join(OUT, 'students-messy.xlsx'), await buildMessyWorkbook());

  console.log(`Sample files written to ${OUT}:`);
  for (const f of fs.readdirSync(OUT)) console.log(`  ${f}`);
  console.log('Template headers:', headers.join(' | '));
}

main().catch((err) => { console.error(err); process.exit(1); });
