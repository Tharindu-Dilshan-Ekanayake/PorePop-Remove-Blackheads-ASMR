/**
 * Daily quests: three a day, the same three for everyone, sized to how far each player has
 * got. What's done of them is kept in the save (`profile.quests`); session.js counts.
 */

/** A day's quests, and what each finished one pays, in climbs of your best stage. */
export const QUESTS_A_DAY = 3
export const QUEST_CLIMBS = 4
/** And once all three are claimed: this many climbs on top, with an XP boost. */
export const QUEST_BONUS = { climbs: 8, boost: 'xp', ms: 10 * 60 * 1000 }

/**
 * `goal(best)` is how much it takes for somebody whose best stage is number `best`; `text`
 * says so. `stage` counts Wins on that stage or a higher one.
 */
const KINDS = {
  win: { icon: 'trophy', goal: (best) => (best < 3 ? 4 : 6), text: ({ goal }) => `Win ${goal} times` },
  climb: { icon: 'legs', goal: (best) => 200 + 50 * Math.min(16, best), text: ({ goal }) => `Climb ${goal} metres` },
  train: { icon: 'treadmill', goal: () => 10, text: ({ goal }) => `Run ${goal} minutes on a treadmill` },
  bubbles: { icon: 'bubble', goal: () => 15, text: ({ goal }) => `Pop ${goal} bubbles` },
  stage: { icon: 'flag', goal: () => 2, stage: (best) => Math.max(1, best - 1), text: ({ goal, stage }) => `Win ${goal} times on Stage ${stage} or higher` },
  gifts: { icon: 'gift', goal: () => 3, text: ({ goal }) => `Open ${goal} free gifts` },
}

export const questText = (quest) => KINDS[quest.kind].text(quest)
export const questIcon = (quest) => KINDS[quest.kind].icon

export const noQuests = () => ({ day: -1, list: [], bonus: false })

/** Day `day`'s quests for a player whose best stage is number `best` (1 = Stage 1). */
export function rollQuests(day, best) {
  const kinds = Object.keys(KINDS)
  const list = []
  // Each day picks from what's left; the multipliers only shuffle.
  for (let i = 0, seed = day * 7919 + 13; i < QUESTS_A_DAY; i += 1, seed = (seed * 31 + 17) % 1_000_003) {
    const [kind] = kinds.splice(seed % kinds.length, 1)
    const { goal, stage } = KINDS[kind]
    const quest = { kind, goal: goal(best), done: 0, claimed: false }
    if (stage) quest.stage = stage(best)
    list.push(quest)
  }
  return { day, list, bonus: false }
}

/** Saved quests, or none if anything about them is off. */
export function cleanQuests(raw) {
  const good = (q) => q && Object.hasOwn(KINDS, q.kind) && Number.isInteger(q.goal) && q.goal > 0 && Number.isFinite(q.done) && q.done >= 0 && (q.kind !== 'stage' || Number.isInteger(q.stage))
  if (!Number.isInteger(raw?.day) || !Array.isArray(raw.list) || raw.list.length !== QUESTS_A_DAY || !raw.list.every(good)) return noQuests()
  return {
    day: raw.day,
    list: raw.list.map(({ kind, goal, done, claimed, stage }) => ({ kind, goal, done: Math.min(goal, done), claimed: claimed === true, ...(kind === 'stage' && { stage }) })),
    bonus: raw.bonus === true,
  }
}

/** Anything to collect: a finished quest, or the bonus for all of them. */
export const questsReady = ({ list, bonus }) => list.some((q) => q.done >= q.goal && !q.claimed) || (list.length > 0 && !bonus && list.every((q) => q.claimed))
