/**
 * First-time AI setup for a new database: the Groq connection used for tutoring and assessment, with
 * gpt-oss-120b, then gpt-oss-20b, then qwen3.8-27b in that order. Existing connections are left as they are
 * (rotate a key with tooling/rotate-provider-key.ts).
 *   node --env-file=../.env tooling/setup-ai.ts
 * Needs GROQ_API_KEY, and GROQ_ZERO_DATA_RETENTION=confirmed once Zero Data Retention is switched on for the Groq
 * organisation (console.groq.com/settings/data-controls): student content is only routed to a provider with
 * verified no-training, zero-retention terms.
 */
import { loadConfig } from '@platform/core'
import { configureLogging } from '@platform/observability'
import { createDatabase } from '@platform/tenancy-db'
import { createSystemDatabase } from '@platform/tenancy-db/system'
import { ADAPTERS, createGateway, localKeyManager, type Actor } from '@platform/ai-gateway'
import { buildPlatform } from '@platform/module-runtime'
import { MODULES } from '../apps/api/src/modules.generated.ts'

const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']
const apiKey = process.env.GROQ_API_KEY?.trim()
if (!apiKey) { console.log('setup-ai: GROQ_API_KEY is not set, skipped'); process.exit(0) }

configureLogging({ level: 'warn' })
const c = loadConfig()
const db = createDatabase(c.appDatabaseUrl)
const system = createSystemDatabase(c.systemDatabaseUrl)
const owner = (await system.query<{ user_id: string; tenant_id: string }>(
  `select m.user_id, m.tenant_id from platform.memberships m join platform.users u on u.id = m.user_id join platform.tenants t on t.id = m.tenant_id
    where t.slug = 'demo-univ' and u.email = 'admin@demo.test' limit 1`)).rows[0]
if (!owner) { console.error('setup-ai: the demo tenant admin was not found (run the seed first)'); process.exit(1) }
const actor: Actor = { userId: owner.user_id, tenantId: owner.tenant_id, isPlatformAdmin: true, roles: ['tenant_admin'] }
let gw: ReturnType<typeof createGateway>
const platform = buildPlatform(MODULES, { db, gateway: () => gw, embeddingDimensions: Number(process.env.EMBEDDING_DIMENSIONS ?? 1024), documents: {} as never, retrieval: {} as never })
gw = createGateway({ system, keyManager: localKeyManager(c.masterKey), environment: c.env, adapters: ADAPTERS, tasks: platform.tasks })

let conn = (await gw.admin.listConnections(actor, null)).find((x: { name: string }) => x.name === 'groq') as { id: string } | undefined
if (conn) {
  console.log('setup-ai: the groq connection exists, left as it is')
} else {
  if (process.env.GROQ_ZERO_DATA_RETENTION !== 'confirmed') {
    console.error('setup-ai: switch on Zero Data Retention for your Groq organisation, then set GROQ_ZERO_DATA_RETENTION=confirmed in .env and run npm run setup again')
    process.exit(1)
  }
  const dataPolicy = { processingLocation: 'US', selfHosted: false, retentionDays: 0, zeroRetention: true, trainsOnData: false, dpaInPlace: true, termsVerified: true, sourceOfTerms: `Operator confirmed Zero Data Retention in the Groq console (setup ${new Date().toISOString().slice(0, 10)}); Groq DPA; console.groq.com/docs/your-data` }
  conn = (await gw.admin.createConnection(actor, { adapter: 'groq', name: 'groq', apiKey, timeoutMs: 60_000, dataPolicy })) as { id: string }
  const test = await gw.admin.testConnection(actor, conn.id)
  if (!test.ok) { console.error(`setup-ai: Groq rejected the key (${test.error?.kind ?? 'unknown'})`); process.exit(1) }
  for (const modelId of MODELS) {
    await gw.admin.approveModel(actor, { adapter: 'groq', modelId, declared: { operations: ['generate', 'stream'], structuredOutput: modelId.startsWith('openai/') ? 'json_schema' : 'json_mode', reasoningControl: true, contextWindow: 131072 } })
  }
  console.log('setup-ai: groq connection created')
}
const candidates = []
for (const modelId of MODELS) {
  const found = (await system.query<{ id: string }>('select id from platform.ai_deployments where connection_id = $1 and model_id = $2 and enabled', [conn.id, modelId])).rows[0]
  candidates.push({ deploymentId: found?.id ?? (await gw.admin.createDeployment(actor, { connectionId: conn.id, modelId })).id })
}
for (const target of ['category:tutoring', 'category:assessment']) await gw.admin.setRoute(actor, { target, candidates })
console.log('setup-ai: tutoring and assessment use Groq (3 models)')
process.exit(0)
