const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const FIXTURES_DIR = path.resolve(__dirname, '../../tests/fixtures');

async function generateFixtures() {
  if (!fs.existsSync(FIXTURES_DIR)) {
    fs.mkdirSync(FIXTURES_DIR, { recursive: true });
  }

  // 1. Generate realistic 100-students file
  console.log('Generating realistic_100_students.xlsx...');
  const wb100 = new ExcelJS.Workbook();
  const ws100 = wb100.addWorksheet('Students');

  const headers = [
    'Student Full Name',
    'Email Address',
    'Grade / Class',
    'Section Name',
    'Parent / Guardian',
    'Contact No',
    'Date of Birth',
    'House',
    'Previous School'
  ];
  ws100.addRow(headers);

  const houses = ['Red Dragons', 'Blue Falcons', 'Green Emeralds', 'Gold Phoenix'];
  const prevSchools = ['St. Xavier School', 'Delhi Public School', 'National Academy', 'Greenwood High'];
  const classrooms = ['Grade 8 - A', 'Grade 8 - B', 'Grade 9 - A', 'Grade 10 - A'];

  for (let i = 1; i <= 100; i++) {
    let name = `Student ${i}`;
    let email = `student${i}@demo.local`;
    let grade = classrooms[i % classrooms.length];
    let section = grade.split(' - ')[1] || 'A';
    let parent = `Parent of Student ${i}`;
    let phone = `9800000${String(i).padStart(3, '0')}`;
    let dob = '2012-05-15';
    let house = houses[i % houses.length];
    let prev = prevSchools[i % prevSchools.length];

    // Quirks
    if (i === 10 || i === 20 || i === 30) {
      // Duplicate email (shared with student 1, 2, 3)
      email = `student${i - 5}@demo.local`;
    }
    if (i === 40 || i === 50) {
      // Missing required field (missing name or email)
      name = '';
    }
    if (i === 60 || i === 70) {
      // Invalid classroom name
      grade = 'Room 999-Z';
    }

    ws100.addRow([name, email, grade, section, parent, phone, dob, house, prev]);
  }

  const file100Path = path.join(FIXTURES_DIR, 'realistic_100_students.xlsx');
  await wb100.xlsx.writeFile(file100Path);
  console.log(`Saved: ${file100Path} (${fs.statSync(file100Path).size} bytes)`);

  // 2. Generate realistic 500-students file
  console.log('Generating realistic_500_students.xlsx...');
  const wb500 = new ExcelJS.Workbook();
  const ws500 = wb500.addWorksheet('Students');
  ws500.addRow(headers);

  for (let i = 1; i <= 500; i++) {
    let name = `Student Bulk ${i}`;
    let email = `bulk.student${i}@demo.local`;
    let grade = classrooms[i % classrooms.length];
    let section = grade.split(' - ')[1] || 'A';
    let parent = `Parent Bulk ${i}`;
    let phone = `9700000${String(i).padStart(3, '0')}`;
    let dob = '2011-08-20';
    let house = houses[i % houses.length];
    let prev = prevSchools[i % prevSchools.length];

    if (i % 50 === 0) {
      email = `bulk.student${i - 1}@demo.local`; // duplicate
    }
    if (i % 75 === 0) {
      grade = 'Room 999-Z'; // invalid classroom
    }

    ws500.addRow([name, email, grade, section, parent, phone, dob, house, prev]);
  }

  const file500Path = path.join(FIXTURES_DIR, 'realistic_500_students.xlsx');
  await wb500.xlsx.writeFile(file500Path);
  console.log(`Saved: ${file500Path} (${fs.statSync(file500Path).size} bytes)`);

  // 3. Generate valid CSV file
  console.log('Generating valid_students.csv...');
  let csvContent = 'Full Name,Email,Grade,Section,Phone\n';
  for (let i = 1; i <= 10; i++) {
    csvContent += `CSV Student ${i},csv.student${i}@demo.local,Grade 8,A,981111110${i}\n`;
  }
  const csvPath = path.join(FIXTURES_DIR, 'valid_students.csv');
  fs.writeFileSync(csvPath, csvContent, 'utf8');
  console.log(`Saved: ${csvPath} (${fs.statSync(csvPath).size} bytes)`);

  // 4. Generate valid OLE2 XLS file (using realistic OLE2 header)
  console.log('Generating valid_legacy.xls...');
  // OLE2 header: \xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1
  const ole2Header = Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]);
  const dummyPayload = Buffer.alloc(1024, 0x00);
  const xlsBuffer = Buffer.concat([ole2Header, dummyPayload]);
  const xlsPath = path.join(FIXTURES_DIR, 'valid_legacy.xls');
  fs.writeFileSync(xlsPath, xlsBuffer);
  console.log(`Saved: ${xlsPath} (${fs.statSync(xlsPath).size} bytes)`);

  console.log('All fixtures created successfully.');
}

generateFixtures().catch(err => {
  console.error('Fixture generation failed:', err);
  process.exit(1);
});
