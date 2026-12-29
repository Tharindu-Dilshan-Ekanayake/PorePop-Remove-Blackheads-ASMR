import { create } from 'zustand'

import { TUTORIAL } from '@shared/balance'
import { knobValues } from '@shared/knobs'
import { createProfile, createSession, guideDone } from '@shared/logic'

/**
 * Everything the UI renders from. Written by the network layer (profile, events) and
 * the 10 Hz game ticker (where you are, your Grip) - never from a frame loop.
 *
 * Components must select narrowly (`useGame((s) => s.profile.wins)`), so a step's XP
 * re-renders the level bar and nothing else.
 */

/** Players in one room (server/src/rooms/GameRoom.js MAX_CLIENTS). */
export const MAX_PLAYERS = 10

export const useGame = create((set) => ({
  /** Authoritative copy of the player's save, as last sent by the server. */
  profile: createProfile('local', 'Player'),
  /** Per-connection state: session start, claimed playtime rewards. */
  session: createSession(Date.now()),
  /** True once the first real profile has arrived. */
  profileLoaded: false,
  /** True once the 3D scene is up; non-essential start-up work waits for it. */
  playable: false,
  /** True once you stand in a room (or play offline): the loading screen stays until then. */
  arrived: false,

  net: {
    /** 'connecting' | 'online' | 'offline' | 'replaced' */
    mode: 'connecting',
    lobbyId: null,
    /** Short code friends join with, for private lobbies. */
    code: null,
    isPrivate: false,
    players: 1,
    maxPlayers: MAX_PLAYERS,
    message: null,
  },
  leaderboards: null,
  /** What a Boxity event may change (shared/knobs.js), as it is now. */
  knobs: knobValues(),

  /**
   * Where you are: section of the climb (-1 lobby), body stand, treadmill run on / stood at.
   */
  zone: { section: -1, stand: -1, pad: -1, padNear: -1 },
  /** Which treadmills you may use. */
  openPads: [true],
  /** Grip left, or -1 while there's nothing to show. */
  grip: -1,

  /** Which modal panel is open: 'rebirth' | 'daily' | 'gifts' | 'store' | ... */
  panel: null,
  /** What your legs trained while you were gone: { ms, xp, from, to }. */
  away: null,

  /** The Wins just brought home: { stage, wins, total, id }. */
  win: null,
  /** A body just unlocked, shown off full screen: { id }. */
  unlocked: null,
  /** The rebirth just made: { rebirths, multiplier, treadmill }. */
  reborn: null,
  /** The last level-up: { from, to, id }. */
  levelUp: null,
  /** SLIPPED! and the like: { title, text, id }. */
  notice: null,
  /** The treadmill bubble to pop: { id, kind }, and how many got away. */
  bubble: null,
  missed: 0,
  /** A popped bubble's boost: { kind, until }. */
  boost: null,
  /**
   * The room's race, as the server last told it (shared/race.js), or null: with `mine`, your
   * own line in it; `running`, whether you're still at it; `since` and `until`, on this clock.
   */
  race: null,
  /** Who's ahead of you, plus one. */
  racePlace: 1,
  /** A short celebration banner: { text, id }. */
  toast: null,

  // --- Actions -----------------------------------------------------------------

  setProfile: (profile, session) => set((s) => ({ profile, session: session || s.session, profileLoaded: true })),
  patchProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
  setNet: (patch) => set((s) => ({ net: { ...s.net, ...patch } })),
  setKnobs: (knobs) => set({ knobs }),
  setZone: (zone) => set({ zone }),
  setOpenPads: (openPads) => set({ openPads }),
  setGrip: (grip) => set({ grip }),
  setPlayable: () => set({ playable: true }),
  setArrived: (arrived) => set({ arrived }),
  setLeaderboards: (leaderboards) => set({ leaderboards }),

  openPanel: (panel) => set({ panel }),
  closePanel: () => set({ panel: null }),
  togglePanel: (panel) => set((s) => ({ panel: s.panel === panel ? null : panel })),

  setAway: (away) => set({ away, panel: 'away' }),
  setWin: (win) => set({ win }),
  setUnlocked: (unlocked) => set({ unlocked }),
  setReborn: (reborn) => set({ reborn }),
  showLevelUp: (from, to) => set({ levelUp: { from, to, id: Date.now() } }),
  clearLevelUp: () => set({ levelUp: null }),
  showNotice: (notice) => set({ notice: { ...notice, id: Date.now() } }),
  clearNotice: () => set({ notice: null }),
  setBubble: (bubble) => set({ bubble }),
  setMissed: (missed) => set({ missed, bubble: null }),
  setBoost: (boost) => set({ boost, bubble: null }),
  setRace: (race) => set({ race }),
  setRacePlace: (racePlace) => set({ racePlace }),
  showToast: (text) => set({ toast: { text, id: Date.now() } }),
  clearToast: () => set({ toast: null }),
}))

/** Non-reactive snapshot for timers and non-React code. */
export const getGame = () => useGame.getState()

/**
 * The guide's step for a new player, or null: when it's over, and until the save has
 * arrived - somebody who has played before mustn't be greeted as if they were new.
 */
export const guideStep = (s) => (s.profileLoaded && TUTORIAL[s.profile.tutorialStep]) || null
export const guideOver = (s) => guideDone(s.profile)
