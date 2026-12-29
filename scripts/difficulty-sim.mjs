/**
 * How hard each stage is for someone ordinary: `play` (server/test/climber.js) goes up every
 * one of them at its recommended level, over and over, and this adds up how often they fell.
 * It should grow step by step, a little less where something new begins.
 *
 *   node scripts/difficulty-sim.mjs [from] [to] [tries] [share of the recommended level] [keys]
 */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'

import { play } from '../server/test/climber.js'
import { STAGES } from '../shared/world.js'

/** One go at a stage, by thumb or on the keyboard. */
function go({ index, seed, share, keys }) {
  const level = Math.max(1, Math.round(STAGES[index].level * share))
  const { top, falls, seconds } = play(index, { seed, level, keys })
  return { index, top, falls, seconds }
}

if (!isMainThread) parentPort.on('message', (job) => parentPort.postMessage(go(job)))
else {
  const [from = 1, to = STAGES.length, tries = 24, share = 1] = process.argv.slice(2, 6).map(Number)
  const keys = process.argv[6] === 'keys'
  const jobs = []
  for (let seed = 1; seed <= tries; seed += 1) for (let index = from - 1; index < to; index += 1) jobs.push({ index, seed, share, keys })
  const runs = STAGES.map(() => [])
  let open = jobs.length
  await new Promise((resolve) => {
    for (let k = 0; k < Math.max(1, Math.min(10, availableParallelism() - 4)); k += 1) {
      const worker = new Worker(new URL(import.meta.url), { workerData })
      const next = () => (jobs.length ? worker.postMessage(jobs.shift()) : worker.terminate())
      worker.on('message', (run) => {
        runs[run.index].push(run)
        open -= 1
        next()
        if (!open) resolve()
      })
      next()
    }
  })
  for (let i = from - 1; i < to; i += 1) {
    const list = runs[i]
    const mean = (f) => list.reduce((sum, r) => sum + f(r), 0) / list.length
    const falls = mean((r) => r.falls)
    const clean = mean((r) => (r.falls === 0 ? 100 : 0))
    console.log(`Stage ${String(i + 1).padStart(2)}  LV ${String(STAGES[i].level).padStart(3)}  falls ${falls.toFixed(1).padStart(4)}  first try ${clean.toFixed(0).padStart(3)}%  gave up ${mean((r) => (r.top ? 0 : 100)).toFixed(0).padStart(3)}%  ${mean((r) => r.seconds).toFixed(0).padStart(3)} s  ${'#'.repeat(Math.round(falls * 4))}`)
  }
}
