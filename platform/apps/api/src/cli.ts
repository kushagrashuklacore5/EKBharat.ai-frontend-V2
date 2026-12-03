/**
 * Platform operations CLI.
 *   node apps/api/src/cli.ts migrate
 *   node apps/api/src/cli.ts tenant:create --slug univ-a --name "University A" --admin admin@univ-a.in
 *   node apps/api/src/cli.ts tenant:enable-module --slug univ-a --module education.tutor
 *   node apps/api/src/cli.ts platform-admin --email ops@example.com
 *   node apps/api/src/cli.ts session:issue --slug demo-univ --email demo.visitor@demo.test --days 30
 *   node apps/api/src/cli.ts module:export <module-id> --slug univ-a > export.json
 *   node apps/api/src/cli.ts module:purge <module-id> --confirm <module-id>
 *   node apps/api/src/cli.ts module:verify-absent <module-id>
 */
import { parseArgs } from 'node:util'
import { loadConfig } from '@platform/core'
import { ensureRoles, migrate, createDatabase } from '@platform/tenancy-db'
import { createSystemDatabase } from '@platform/tenancy-db/system'
import { createIdentityService, devOutboxTransport } from '@platform/identity'
import { migrationSetsFor } from '@platform/module-runtime'
import { randomToken, sha256, newId } from '@platform/core'
import { recordSystemAudit } from '@platform/audit'
import { exportModuleData, purgeModule, verifyModuleAbsent } from '@platform/module-runtime/lifecycle'
import { MODULES } from './modules.generated.ts'

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { days: { type: 'string' }, slug: { type: 'string' }, name: { type: 'string' }, admin: { type: 'string' }, email: { type: 'string' }, module: { type: 'string' }, confirm: { type: 'string' } },
})
const [cmd, arg] = positionals
const config = loadConfig()
const system = createSystemDatabase(process.env.SYSTEM_DATABASE_URL ?? config.databaseUrl)

async function tenantId(slug?: string): Promise<string> {
  if (!slug) throw new Error('--slug is required')
  const r = await system.query<{ id: string }>('select id from platform.tenants where slug = $1', [slug])
  if (!r.rows[0]) throw new Error(`tenant ${slug} not found`)
  return r.rows[0].id
}

try {
  switch (cmd) {
    case 'migrate': {
      await ensureRoles(config.databaseUrl)
      const r = await migrate(config.databaseUrl, migrationSetsFor(MODULES))
      console.log(r.applied.length ? r.applied.join('\n') : 'up to date')
      break
    }
    case 'tenant:create': {
      const db = createDatabase(config.appDatabaseUrl)
      const id = createIdentityService({ system, db, mail: devOutboxTransport(system), publicBaseUrl: config.publicBaseUrl })
      console.log(await id.createTenant({ slug: values.slug!, name: values.name ?? values.slug!, adminEmail: values.admin! }))
      await db.close()
      break
    }
    case 'tenant:enable-module': {
      const t = await tenantId(values.slug)
      if (!MODULES.some((m) => m.id === values.module)) throw new Error(`module ${values.module} is not installed`)
      await system.query('update platform.tenants set enabled_modules = array(select distinct unnest(enabled_modules || $2::text)) where id = $1', [t, values.module])
      console.log('enabled')
      break
    }
    case 'platform-admin':
      await system.query('update platform.users set is_platform_admin = true where email = $1', [values.email?.toLowerCase()])
      console.log('ok')
      break
    case 'session:issue': {
      // For the website's Vidya gateway, which signs visitors in itself and calls the Tutor as ONE learner.
      // Only an active, adult, student-only account (never staff or a platform admin); at most 30 days; audited.
      // The token is printed once: store it as a secret (TUTOR_SESSION_TOKEN) and never in a file in the repository.
      const days = Number(values.days ?? 30)
      if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error('--days must be 1 to 30')
      const tid = await tenantId(values.slug)
      const u = (await system.query<{ id: string; roles: string[]; is_platform_admin: boolean; age_attestation: string | null }>(
        `select u.id, m.roles, u.is_platform_admin, u.age_attestation from platform.users u
           join platform.memberships m on m.user_id = u.id and m.tenant_id = $1 and m.status = 'active' where u.email = $2`,
        [tid, values.email?.toLowerCase()])).rows[0]
      if (!u) throw new Error('no active member with that email in this tenant')
      if (u.is_platform_admin || u.roles.length !== 1 || u.roles[0] !== 'student') throw new Error('only a student-only account may be used by the gateway')
      if (u.age_attestation !== 'adult') throw new Error('the account has not confirmed it is 18 or older')
      const token = randomToken(32), id = newId(), expires = new Date(Date.now() + days * 86_400_000)
      await system.tx(async (tx) => {
        await tx.query('insert into platform.sessions (id, tenant_id, user_id, token_hash, expires_at) values ($1, $2, $3, $4, $5)', [id, tid, u.id, sha256(token), expires])
        await recordSystemAudit(tx, { tenantId: tid, actorUserId: null, action: 'session.issued_for_gateway', targetType: 'session', targetId: id, metadata: { days } })
      })
      console.log(token)
      console.error(`session ${id} valid until ${expires.toISOString()}; revoke with: update platform.sessions set revoked_at = now() where id = '${id}'`)
      break
    }
    case 'module:export':
      console.log(JSON.stringify(await exportModuleData(config.databaseUrl, arg!, await tenantId(values.slug)), null, 2))
      break
    case 'module:purge':
      console.log(await purgeModule(config.databaseUrl, system, arg!, values.confirm ?? ''))
      break
    case 'module:verify-absent': {
      const left = await verifyModuleAbsent(system, arg!)
      console.log(left.length ? `NOT absent:\n${left.join('\n')}` : 'absent')
      if (left.length) process.exitCode = 1
      break
    }
    default:
      console.error('unknown command; see header of apps/api/src/cli.ts')
      process.exitCode = 1
  }
} finally {
  await system.close()
}
