// [standalone audit] Coverage for the classroom matching added in LMS commit e86611d ("smart classroom mapping"),
// which shipped without tests: normalised grade/section and name matching (kept), and classroom auto-creation
// (now opt-in via autoCreateClassrooms / SOA_AUTO_CREATE_CLASSROOMS=true).
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { loadStudentSchema } = require('../src/validation/studentSchema');
const { PostgresLmsAdapter } = require('../src/adapters/lms/PostgresLmsAdapter');
const { createLmsTestDatabase, counts } = require('./fixtures/lmsTestDatabase');

globalThis.fetch = () => { throw new Error('Network access is not allowed in tests'); };
const schema = loadStudentSchema();
const ADMIN_S1 = { userId: 1, role: 'admin', universityId: 1 };
const ADMIN_S2 = { userId: 2, role: 'admin', universityId: 2 };
const adapterFor = (db, opts = {}, actor = ADMIN_S1) => new PostgresLmsAdapter({ sql: db.sql, actor, schema, ...opts });
const student = (email) => ({ fullName: 'Rahul Sharma', email, parentName: null, phone: '+91 98765 43210', dob: '2010-05-17', admissionDate: null, bloodGroup: null, address: null });

async function withStudent(actor = ADMIN_S1) {
  const db = await createLmsTestDatabase();
  await adapterFor(db, {}, actor).createStudent({ idempotencyKey: 'job-1:2:createStudent', student: student('rahul@example.com') });
  return db;
}
const assign = (db, extra, opts = {}, actor = ADMIN_S1) => adapterFor(db, opts, actor).assignStudentToClassroom({
  idempotencyKey: 'job-1:2:assignStudentToClassroom', studentEmail: 'rahul@example.com', ...extra,
});
const classOf = async (db) => (await db.get("SELECT sca.classroomId AS id FROM student_classroom_assignment sca JOIN users u ON u.id = sca.studentId WHERE u.email = 'rahul@example.com'"))?.id;

describe('normalised matching (existing classrooms only)', () => {
  for (const [label, className, section] of [['"Grade 10" / "Section A"', 'Grade 10', 'Section A'], ['"10th" / "Sec A"', '10th', 'Sec A'], ['"Class 11" / "div b"', 'Class 11', 'div b']]) {
    it(`${label} finds the existing classroom`, async () => {
      const db = await withStudent();
      const r = await assign(db, { className, section });
      assert.equal(r.outcome, 'assigned');
      assert.equal(await classOf(db), className.includes('11') ? 2 : 1);
    });
  }

  it('matches by classroom name ("Grade 11 - B")', async () => {
    const db = await withStudent();
    assert.equal((await assign(db, { className: 'Grade 11 - B', section: 'B' })).outcome, 'assigned');
    assert.equal(await classOf(db), 2);
  });

  it('a normalised value that matches two classrooms is still reported as ambiguous', async () => {
    const db = await withStudent();
    assert.equal((await assign(db, { className: 'Grade 12', section: 'Section C' })).outcome, 'classroom_ambiguous');
  });

  it('never matches another school\'s classroom', async () => {
    const db = await createLmsTestDatabase();
    await adapterFor(db, {}, ADMIN_S2).createStudent({ idempotencyKey: 'job-9:2:createStudent', student: student('rahul@example.com') });
    // School 2 has only "Grade 10 - A"; "Grade 11 - B" exists in school 1 only.
    assert.equal((await assign(db, { className: 'Grade 11', section: 'B' }, {}, ADMIN_S2)).outcome, 'classroom_not_found');
  });
});

describe('classroom auto-creation is opt-in', () => {
  it('default: an unknown class is reported and nothing is created', async () => {
    const db = await withStudent();
    const before = await counts(db);
    const rooms = (await db.get('SELECT COUNT(*) AS n FROM classrooms')).n;
    assert.equal((await assign(db, { className: 'Grade 9', section: 'Q' })).outcome, 'classroom_not_found');
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM classrooms')).n, rooms);
    assert.deepEqual(await counts(db), before);
  });

  it('autoCreateClassrooms: true creates "Grade 9 - Q" in the actor\'s school and assigns the student', async () => {
    const db = await withStudent();
    const r = await assign(db, { className: 'Grade 9', section: 'q' }, { autoCreateClassrooms: true });
    assert.equal(r.outcome, 'assigned');
    const room = await db.get("SELECT id, name, grade, section, university_id, studentCount FROM classrooms WHERE name = 'Grade 9 - Q'");
    assert.deepEqual([room.grade, room.section, room.university_id, room.studentCount], ['9', 'Q', 1, 1]);
    assert.equal(await classOf(db), room.id);
  });

  it('never writes users.classroom_id', async () => {
    const db = await withStudent();
    await assign(db, { className: 'Grade 9', section: 'Q' }, { autoCreateClassrooms: true });
    assert.equal((await db.get("SELECT classroom_id FROM users WHERE email = 'rahul@example.com'")).classroom_id, null);
  });
});
