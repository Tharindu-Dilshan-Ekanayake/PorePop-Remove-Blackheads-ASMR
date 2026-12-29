/** What changes every frame, or is shared outside React. */
export const live = {
  /** The running Spa, or null. */
  spa: null,
  /** The pores of a client whose view was taken down: {client, pores}. */
  notes: null,
  /** Called after each drawn frame (the guide's ring). */
  afterFrame: null,
  /** Is the game on the screen, not behind its cover? */
  shown: false,
  frames: 0,
  /** Frames that were really drawn; `timed` and `spent` (ms): those that followed another one. */
  drawn: 0,
  timed: 0,
  spent: 0,
  calls: 0,
  triangles: 0,
  maxCalls: 0,
  maxTriangles: 0,
}
