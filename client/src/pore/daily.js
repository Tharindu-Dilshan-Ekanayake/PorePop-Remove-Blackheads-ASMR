import { random } from './engine/random'

/** Something new every day: three small tasks, and a gift. Nothing is lost by staying away. */
const POOL = [
  { id: 'pores', text: (n) => `Empty ${n} pores`, goals: [60, 90, 120], pays: 25 },
  { id: 'big', text: (n) => `Get out ${n} giant plugs`, goals: [4, 6, 8], pays: 25 },
  { id: 'clients', text: (n) => (n > 1 ? `Make ${n} clients glow` : 'Make a client glow'), goals: [1, 2], pays: 35 },
  { id: 'combo', text: (n) => `Reach a combo of ${n}`, goals: [12, 18, 25], pays: 25 },
  { id: 'gold', text: (n) => (n > 1 ? `Find ${n} golden plugs` : 'Find a golden plug'), goals: [1, 2], pays: 30 },
  { id: 'calm', text: (n) => `Cool ${n} red spots`, goals: [30, 50], pays: 20 },
  { id: 'fingers', text: (n) => `Squeeze out ${n} with your fingers`, goals: [20, 35], pays: 20 },
  { id: 'wish', text: (n) => (n > 1 ? `Grant ${n} clients’ wishes` : 'Grant a client’s wish'), goals: [1, 2], pays: 35 },
  { id: 'rush', text: () => 'Play a rush', goals: [1], pays: 25 },
]
export const ALL_THREE = 50
export const GIFTS = [20, 30, 40, 50, 60, 80, 150]

/** The player's own day: 2026-12-29. */
export function today(at = new Date()) {
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`
}

export function tasksOf(day) {
  const rnd = random(Number(day.replaceAll('-', '')) * 7)
  rnd()
  const left = [...POOL]
  return Array.from({ length: 3 }, () => {
    const t = left.splice(Math.floor(rnd() * left.length), 1)[0]
    return { ...t, goal: t.goals[Math.floor(rnd() * t.goals.length)] }
  })
}

/** Today's page: {day, did: {task id: how much}, paid: [task ids], gift: taken}. */
export const freshDay = (day = today()) => ({ day, did: {}, paid: [], gift: false })

/** Anything to pick up? */
export function waiting(daily) {
  if (!daily.gift) return true
  const tasks = tasksOf(daily.day)
  return tasks.some((t) => (daily.did[t.id] ?? 0) >= t.goal && !daily.paid.includes(t.id)) || (tasks.every((t) => daily.paid.includes(t.id)) && !daily.paid.includes('all'))
}
