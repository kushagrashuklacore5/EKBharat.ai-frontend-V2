/**
 * Text generation uses three Groq models in order, each with its own per-minute allowance:
 * gpt-oss-120b, then gpt-oss-20b, then qwen3.8-27b. (The local CPU model was too slow to answer a waiting student.)
 *   set -a; . ./.env; set +a; node tooling/setup-groq-fallbacks.ts
 */
import { loadConfig } from '@platform/core'
import { configureLogging } from '@platform/observability'
import { createDatabase } from '@platform/tenancy-db'
import { createSystemDatabase } from '@platform/tenancy-db/system'
import { ADAPTERS, createGateway, localKeyManager, type Actor } from '@platform/ai-gateway'
import { buildPlatform } from '@platform/module-runtime'
import { MODULES } from '../apps/api/src/modules.generated.ts'

configureLogging({ level: 'warn' })
const c = loadConfig()
const db = createDatabase(c.appDatabaseUrl)
const system = createSystemDatabase(c.systemDatabaseUrl)
const owner = (await system.query<{ user_id: string; tenant_id: string }>(
  `select m.user_id, m.tenant_id from platform.memberships m join platform.users u on u.id = m.user_id join platform.tenants t on t.id = m.tenant_id
    where t.slug = 'demo-univ' and u.email = 'admin@demo.test' limit 1`)).rows[0]
if (!owner) { process.stderr.write('The demo tenant admin was not found\n'); process.exit(1) }
const actor: Actor = { userId: owner.user_id, tenantId: owner.tenant_id, isPlatformAdmin: true, roles: ['tenant_admin'] }
let gw: ReturnType<typeof createGateway>
const platform = buildPlatform(MODULES, { db, gateway: () => gw, embeddingDimensions: Number(process.env.EMBEDDING_DIMENSIONS ?? 1024), documents: {} as never, retrieval: {} as never })
gw = createGateway({ system, keyManager: localKeyManager(c.masterKey), environment: c.env, adapters: ADAPTERS, tasks: platform.tasks })

const conn = (await gw.admin.listConnections(actor, null)).find((x: { name: string }) => x.name === 'groq') as { id: string } | undefined
if (!conn) { process.stderr.write('The groq connection was not found\n'); process.exit(1) }
const candidates = []
for (const modelId of ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']) {
  const found = (await system.query<{ id: string }>('select id from platform.ai_deployments where connection_id = $1 and model_id = $2 and enabled', [conn.id, modelId])).rows[0]
  candidates.push({ deploymentId: found?.id ?? (await gw.admin.createDeployment(actor, { connectionId: conn.id, modelId })).id })
}
for (const target of ['category:tutoring', 'category:assessment']) {
  const r = await gw.admin.setRoute(actor, { target, candidates })
  process.stdout.write(`${target}: version ${(r as { version?: number }).version ?? '?'}\n`)
}
process.exit(0)
