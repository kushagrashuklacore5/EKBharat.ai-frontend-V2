/**
 * The maths solver for local development: the Python service in services/math-solver on a fixed port.
 *   node tooling/math-solver.ts            (MATH_SOLVER_PORT, default 8091)
 * Install it once with: python services/math-solver/setup_env.py
 */
import { startMathSolver } from '@platform/math-client'

const port = Number(process.env.MATH_SOLVER_PORT ?? 8091)
const solver = await startMathSolver({ port, workers: 2 })
console.log(`maths solver ready on ${solver.baseUrl}`)
const stop = () => { void Promise.resolve(solver.stop?.()).finally(() => process.exit(0)) }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
setInterval(() => {}, 1 << 30)
