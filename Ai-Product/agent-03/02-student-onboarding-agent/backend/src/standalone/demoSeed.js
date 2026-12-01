'use strict';
/**
 * Sample school for demos (replaces the LMS's real directory).
 *   School 1 "Demo Academy" (plan: professional = no student limit)
 *   Admin:     admin@demo.local
 *   Classes:   Grade 8 - A, Grade 8 - B, Grade 9 - A, Grade 10 - A
 * Change DEMO_PASSWORD (or set SOA_DEMO_MODE=false) before showing this outside your team.
 */
const bcrypt = require('bcryptjs');

const DEMO_PASSWORD = 'demo1234';
const DEMO_ACCOUNTS = [{ role: 'admin', name: 'Priya Admin', email: 'admin@demo.local' }];

async function seedDemoSchool(sql) {
  const existing = await sql.get('SELECT COUNT(*) AS n FROM users');
  if (existing && existing.n > 0) {
    const uni2 = await sql.get('SELECT id FROM universities WHERE id = 2').catch(() => null);
    if (!uni2) {
      const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
      await sql.run("INSERT INTO universities (id, name, area, subscriptionPlan) VALUES (2, 'Other Academy', 'Other City', 'professional')").catch(() => {});
      await sql.run("INSERT INTO users (id, name, email, password, role, university_id, isApproved) VALUES (2, 'Other Admin', 'admin@other.local', ?, 'admin', 2, 1)", [hash]).catch(() => {});
    }
    return false;
  }
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await sql.transaction(async () => {
    await sql.run("INSERT INTO universities (id, name, area, subscriptionPlan) VALUES (1, 'Demo Academy', 'Demo City', 'professional')");
    await sql.run("INSERT INTO users (id, name, email, password, role, university_id, isApproved) VALUES (1, 'Priya Admin', 'admin@demo.local', ?, 'admin', 1, 1)", [hash]);
    for (const [grade, section] of [['8', 'A'], ['8', 'B'], ['9', 'A'], ['10', 'A']]) {
      await sql.run('INSERT INTO classrooms (university_id, name, grade, section) VALUES (1, ?, ?, ?)', [`Grade ${grade} - ${section}`, grade, section]);
    }
    // University 2 for multi-tenant isolation
    await sql.run("INSERT INTO universities (id, name, area, subscriptionPlan) VALUES (2, 'Other Academy', 'Other City', 'professional')");
    await sql.run("INSERT INTO users (id, name, email, password, role, university_id, isApproved) VALUES (2, 'Other Admin', 'admin@other.local', ?, 'admin', 2, 1)", [hash]);
  });
  return true;
}

module.exports = { seedDemoSchool, DEMO_PASSWORD, DEMO_ACCOUNTS };
