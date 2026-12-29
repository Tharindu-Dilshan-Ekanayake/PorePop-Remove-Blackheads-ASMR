# PorePop: what the client is now

Since 2026-12-29 the client starts a different game: a face spa where you clear blackheads, built to
match the PorePop video in `reference/`. `client/src/main.jsx` renders `client/src/pore/PoreApp.jsx`.
**Everything below "+1 Centipede Legs" describes the older game**: its source is still here
(`App.jsx`, `shared/`, most of `server/`) but isn't in the client build. The goal, limits, rendering and HUD rules
there still apply to both.

- **Deploying:** every push to `dev` or `main` ships to Bloxity as `porepop-remove-blackheads-asmr` (`deploy.yml`): `dev` to
  https://porepop-remove-blackheads-asmr.dev.play.bloxity.io, `main` to players. It needs the repository secret
  `LEGION_DEPLOY_TOKEN`, which is never written in a file. The server runs the centipede's rooms, boards and knobs only
  under that game's id (`isCentipede`). It sleeps when nobody plays; `online.js` wakes it through the matchmaker.
- **Name:** "PorePop! Removes Blackheads ASMR" (`client/index.html`, `TITLE` in `pore/rules.js`, `ui/Cover.jsx`). "PorePop" is
  also an existing Roblox game's name.
- **Engine:** `pore/engine/Spa.js`, plain three.js, one `update()` a frame. It never touches the store:
  `PoreApp` reads its events at 10 Hz. Prices, tools and clients are in `pore/rules.js`.
- **Paint** (soreness, gel, cream, clay) is one texture over the face (`engine/paint.js`); pores are instanced.
- **Faces, hands, shirt:** `client/public/face/*.bin`, built by `scripts/build-face.mjs` from MakeHuman (CC0).
- **Sound is the point: it's ASMR.** Made in code (`pore/sound.js`), built behind the loading screen, heard after the
  first tap. Close and soft, on the side of the head the tool is on, never sudden.
  **No steady noise, ever:** hissing beds (rain, rubbing, the vacuum) sounded like wind and were taken out. Wet is bubbles
  (`blip`, `goo`), dry is ticks (`crackle`), the vacuum purrs, and there's quiet in between.
  Loudest 50 ms, measured: pops -28 to -22 dB, squeezing -40 rising to -30, rubbing -38 to -32, rooms -35 or less.
  Keep that order: tools over the room.
- **Tools** are models made in code (`engine/tools3d.js`). Their icons are pictures of those same models, taken behind the
  loading screen and again after an upgrade, polish or mask (`engine/photo.js`, `pics.js`): never draw an icon by hand.
- **Guide** (`GUIDE` in `rules.js`): eight steps, only for someone's first time. A finger shows what to do, only that step's
  tool is lit, Skip ends it, Settings plays it again. A step with nothing left to do passes by itself.
- **On touch the tool works above the finger** (`lift()` in `Spa.js`, 62-86 px), or the finger hides the pop. Whatever aims
  or points at a spot adds it. Settings can put it back under the finger. While a finger works, the side buttons fade (`.working`).
- **Nobody leaves before the whole face is done:** every pore popped, tidied, cooled and closed. There is no Finish button;
  Find glows when 4 spots or fewer are left. The Rush is the exception.
- **Warm wax** (350 coins): spread a strip (`STRIP` dabs), it sets in a second, a drag pulls it off. It shares the clay's sheet
  (`clay.wax`), takes hard pores too, never sore ones or a boss. A pulled sheet leaves sideways (`clay.off`), never at the camera.
- **Places** (`PLACES` in `rules.js` and `engine/places.js`): every third client from the 8th on comes for their back, every third
  from the 13th for their ears; specials, bosses and the Rush stay on the face. Ears are the same heads seen from the side, with
  their own paint uv. A back is its own model (`back-*.bin`, 0.3 MB, fetched when it's next): turned round so that it looks
  along +z like a face, in towels, open where nobody can look, so the camera only goes `yaw` round it. After changing where
  pores go, check that the camera can see every one of them: a client can't leave before all are done.
- **Skin looks real through small things, kept faint:** relief and pigment in the detail texture, moles and freckles (extra
  instances of the holes), stubble, a soft tool shadow worked out per vertex. Strong freckles look like pores.
- **Calm by default:** a client has no timer. The clock is only in the **Rush** (60 s, from the third client, the same
  plain tools for everyone). Every third client is special (`SPECIALS`); staying away never costs anything (`daily.js`).
- **Challenges** (numbers and texts in `rules.js`), never in the Rush, never a "game over":
  - *Wishes* (`WISHES`): each client from the second on asks for something; granted pays `wishPay`, missed costs nothing.
    Followed in `digest` (`wishAfter` in `store.js`).
  - *Hard* pores (grey crust, client 4 on) need gel first; *sore* ones (red ring, client 7 on) only take tweezers. `Spa.suits(p)`
    decides, `refuse(p)` says so. Every tool must ask it. Whatever is remembered per pore goes in `Spa.notes()`.
  - *Boss* (`BOSS`), every fifth client: four steps with four free tools. It has one finer mesh of its own (one draw call more).
  - *Plug book* (`PLUGS`, on the gift button's second page): striped plugs, two clients in three; three only from bosses.
- **Coins** buy tools, their upgrades, and looks (`LOOKS`). Looks never make anyone better.
- **Leaderboards** (`server/src/spaBoards.js`, `pore/online.js`): Rush this week, Stars, Pores. The game is played on the
  device, so a score is a claim, kept within what a person can do: not cheat-proof. Guests show as "Guest 1234".
  The game never waits for the server; `/?offline` does without.
- **Saves** are on the device only (`porepop.save.v1`).
- **The top left corner is the host site's**, for its logos: nothing of ours goes there on any screen (menus and the loading
  screen included). Its size is `--logo-w` / `--logo-h` at the top of `pore.css` (150x48, a guess until Bloxity's is known);
  the rest follows from `--under` and `--beside`.
- **Bars** (`.po-bar`) have no rounded clip with something moving inside: that froze the first pops for 100 ms.
- `/?debug` gives `window.__pore`.

Measured 2026-12-29 on a fast laptop, 150 pores on one face (the game has 46-64 on the first clients):

| Metric              | LOW    | MEDIUM  | HIGH    |
|---------------------|--------|---------|---------|
| Draw calls          | 14     | 14      | 14      |
| Triangles           | 89.0k  | 121.8k  | 145.8k  |
| Texture memory      | 2.3 MB | 5.3 MB  | 9.3 MB  |
| Largest texture     | 512    | 1024    | 1024    |
| Slowest frame       | 17 ms  | 17 ms   | 18 ms   |

After the challenges and the optimizing (same day): at most 12 calls and 88.4k / 121.1k / 145.1k triangles, slowest frame 18 ms.
After the wax and the realism (same day): at most 11 calls with 150 pores (13 seen in a Rush) and the same triangles, textures and
frame times. Without a graphics card a phone close-up on LOW went from 23.5 to 27 ms: the skin's shader is what to trim first.
Backs and ears are lighter than faces: at most 7 and 10 calls, 64.0k / 93.9k / 117.9k triangles with 150 pores on a back, 72.2k (LOW)
and 112.0k (HIGH) on ears; without a graphics card 17 and 21 ms against 27.5 for a face.
A close-up on LOW, before that, drawn without a graphics card, only for comparing: 24 ms at 390x844 (36 before), 41 ms at 1366x768 (66).

Download before playable 0.93 MB; on Fast 4G with a 4x slower CPU 0.8 s to the first choice and 1.7 s from Start to
playing, even for someone who taps Start at once; SDK excluded.
Known gaps: no low-end device tried; sounds were measured, not judged by ear; the published server's address in
`online.js` is untested.

---

# +1 Centipede Legs: project rules

A centipede with your Bloxity avatar's head: train for legs, climb twenty stages of walls for
Wins, unlock bodies, rebirth. Built to match the reference video in `reference/` (local
only, never committed). React Three Fiber + three.js client (`client/`), Colyseus server
(`server/`), shared game rules (`shared/`). No physics engine.

## The goal

**The game must look good and run without lag on low-end PCs and low-end phones.** Every
change is judged against that first. Priority: performance, then gameplay, then visuals.

Design for these devices, not for the development machine:

- **Phone:** budget Android, 2-3 GB RAM, weak GPU, 4G connection.
- **PC:** integrated graphics, 2-4 cores, 4 GB RAM, no graphics card.

Target 60 FPS on both, and never a steady drop below 45.

## Budgets

Limits are for the LOW preset with a **full room of 10 players**, long bodies (60+ legs), in
the lobby, which is the heaviest place, everyone in a hat. "Now" was measured on 2026-12-29.

| Metric                               | LOW limit | LOW now                             | MEDIUM / HIGH limit | MEDIUM / HIGH now |
|--------------------------------------|-----------|-------------------------------------|---------------------|-------------------|
| Draw calls                           | 80        | 50                                  | 150                 | 54 / 69           |
| Triangles on screen                  | 100k      | 76.5k                               | 300k                | 165k / **255k**   |
| Largest texture side                 | 512 px    | 512 px                              | 1024 px             | 1024 px           |
| Texture memory                       | 64 MB     | 5.2 MB                              | 128 MB              | 20.7 MB           |
| Download before playable             | 5 MB      | 0.41 MB, SDK and avatars excluded   | 10 MB               | same              |
| Time to playable (4G, 4x slower CPU) | 5 s       | 2.8 s, SDK and avatars excluded     | -                   | -                 |

- Triangles are the tight one, on HIGH most of all.
- Every stage costs about the same as the lobby or less: at most 50 calls and 76k triangles on LOW,
  69 and 255k on HIGH, with a full room in hats.
- Bodies are most of the triangles. Only you and the 4 closest others are drawn in full; the
  rest use the far shapes (`critterNear`, `critterNearTo`, `critterFar` in `quality.js`).
- On a weak GPU the cost is pixels, not triangles: a cheaper shader or less overdraw helps
  more than a simpler shape.
- If a feature breaks a limit, simplify or remove the feature. Don't raise the limit.
- When a change moves a "Now" number, update it here.

## Looking good on LOW

Build and approve every visual on LOW first, then add extras for MEDIUM and HIGH. LOW must
look finished, not like something is missing. Use the cheap techniques already here:

- **Surface detail:** the `STYLE` patterns in `client/src/game/materials.js` (studs, checker,
  lawn, planks...). They are drawn in the shader and use no texture memory. Add a style
  before adding a texture.
- **Words in the world:** `client/src/game/text/`. Every sign shares one letter texture and
  two draw calls (flat and facing the camera). Never a canvas per sign.
- **Centipedes:** `client/src/game/critter/`. One instanced mesh per kind of body in use, one
  for all outlines, one for all blob shadows, each for near and for far. A head is baked into
  one mesh and one texture.
- **How a body moves:** `critter/chain.js`. Segments follow the path the head took. A jump is
  never part of that path (segments would pile up on the spot): its height runs down the body
  as a wave. Falling off a wall brings the whole body down with the head, or back down the way
  it came up where there's no room to lie (ledges). A body laid out on the floor winds, so it
  never lies on itself.
- **Every stage has a theme** (garden, pond, beach... castle): `THEMES` in `world/decor.js`, made of the
  small things in `world/toys.js`; Stage 7's candy land is `world/candy.js`. All boxes in the stage's own
  `BlockSet`, 150-670 a stage: no draw call more. On a wall, whatever overlaps goes a `layer` further out.
  Yellow side walls look muddy in the shade: go for peach or orange.
- **What moves on the walls:** `world/Movers.jsx`. Every sliding or blinking panel, platform,
  beam and gust in sight is one instanced mesh; a frame changes only numbers in its matrices.
- **Colour and mood:** palettes in `sceneStyle.js` and `world/looks.js`, plus fog and sky.
- **Shadows:** blob shadows. Realtime shadows are HIGH only.
- No bloom or other post-processing on LOW. Keep see-through areas small: large overlapping
  ones are what weak GPUs handle worst.

## Rendering rules

- **Everyone starts on LOW**, on strong PCs too; MEDIUM and HIGH are picked in Settings.
- **Presets decide.** Every visual feature reads its settings from
  `client/src/store/quality.js`: `useQuality` in React, `getQuality()` in frame loops. Add a
  field to all three presets instead of checking for a device inside a component.
- **No separate meshes for repeated objects.** Static boxes go in a `BlockSet`, other static
  shapes in a `PropBuilder` (`blocks.js`), moving copies in one `InstancedMesh`.
- **No two surfaces in one plane, or they flicker.** Flat decoration stands at least `PROUD`
  (0.04, `world/stages.js`) off what it's on, boxes never share a face, and coloured floors
  are cut to fit each other with `pave()` (`world/paving.js`) instead of being stacked.
- **Nothing between the camera and the player.** Stage titles lie on the wall, or hang 8 m in front of
  it where panels slide or blink under them (`titleAt` in `world.js`); either way they vanish while you
  climb. Hint boards stand by the side wall, and no arrow goes behind a title.
- **A wall starts where you come from:** its first white part is in the middle, with an arrow over it.
  Rows that touch must share a column, or nobody gets up.
- **A stage is 32 m wide** (`HALF_W` in `world.js`). Props by the side walls are placed from `W`, so they follow it;
  the WIN pads (`PAD.x`), podium, strip, platforms, slides and windows have their own numbers: scale them along.
  The pads stay near the middle, or a phone held upright doesn't show them.
- **Draw order:** centipedes first, then the world, the ground, and the sky last, so nothing
  hidden is shaded.
- **Share materials** through `sharedMaterials()`. A new shader must be compiled before it is
  first drawn (`ShaderWarmup.jsx`, or `compileAsync` then `linkPrograms`), or it causes a
  visible freeze on weak GPUs.
- **Nothing allocated per frame.** No `new Vector3/Color/Matrix4...`, `.clone()`, `.map()`,
  `.filter()` or object spread inside `useFrame`. Use module-level scratch objects (`_m`,
  `_q`, `_p`, as the existing files do).
- **No React or store updates inside `useFrame`.** Per-frame state lives in
  `game/runtime.js`. The 10 Hz loop in `game/ticker.js` copies slow-changing state to the
  store, and only when it changed.
- **Fixed pools** for particles and popups. Reuse the oldest when full.
- **LOW gets no particles.**
- **Dispose** geometries, materials and textures on unmount. A change of graphics level
  rebuilds the whole 3D view.

## Loading and weak networks

- **The loading screen stays until you stand in a room** (`arrived` in the store, `entered` in `App.jsx`): nobody
  sees "Connecting…" in the lobby. The networking code is fetched meanwhile.
- The lobby loads first. The climb (`world/Climb.jsx`) and every panel stay in their own
  chunks; the networking code loads next to the game, not in front of it.
- Work not needed for the first frame waits until the game is playable, then runs in
  `requestIdleCallback`.
- **Every `lazy()` component and every remote asset needs an `ErrorBoundary` or a fallback.**
  `Suspense` does not catch a failed download, and one uncaught failure removes the whole
  game from the screen.
- State the bundle size of any new dependency before adding it. Prefer writing 50 lines to
  adding a library.
- Models: GLB, compressed, at most 1 MB. Images: WebP, within the texture limit.

## HUD and controls

- Every feature works by touch and by keyboard/mouse from the first version.
- **Touchscreen laptops use fingers, mouse and keys in one game.** `useTouch` goes by the last one used.
  The joystick takes fingers only (`TouchControls.jsx`); the mouse turns the camera anywhere.
- Check the HUD at 844x390 and **724x319** (phone landscape, without and with the browser's bars), 390x844 (phone portrait) and 1366x768 (small
  laptop): no overlaps, no cut-off text.
- Animate only `transform` and `opacity`. No `backdrop-filter`, and no animated `filter`,
  `box-shadow` or layout properties.
- **No gradients on boxes, no conic gradients, no masks.** The browser builds a GPU shader
  the first time each kind shows up, and the game freezes for 200-500 ms meanwhile. Use
  `brick(COLORS.x)` from `ui/hud/style.js`, and flat SVG shapes for light. Cards slide in;
  they never scale in. Gradient lettering (`StrokeText`) is fine.
- Values that change every frame are written through refs, not React state.

## Game rules and network

- `shared/` runs on both sides: `balance.js` (every number), `logic.js`, `session.js` (one
  player's game), `world.js` (every wall, as boxes), `bands.js` (stages 11-20, wall by wall),
  `hazards.js` (what moves, blinks, burns or blows, and when), `mover.js` (walking and climbing),
  `quests.js` (daily quests), `emotes.js` (the emotes), `race.js` (the room's race).
- **Everything that moves goes by one clock:** `runtime.time`, set from the server's `now`. Work
  positions out from the time, never step them, and keep every `period` a divisor of 3600.
- **Everything is sold for Wins.** No coins, no Bloxity Gems. Prices are in `balance.js`
  (`PRODUCTS`, bodies); levels cost `priceOf(sku, level)`. The client sends `buy({ sku })`.
- **The guide runs once:** train, climb, take the Wins, buy a body, over. No "skip" buttons or
  offers, and taking Wins sends you straight home.
- **Every climb starts at Stage 1.** There is no stage door or checkpoint: don't bring one back. The
  glowing floor sends you back to the start of that stage. Steps on higher stages pay more XP
  (`climbXp`), so the way up is worth something too.
- **Zigzags steer themselves:** hold up, and under glass the centipede goes to where the next white part
  begins (`wayAcross` in `mover.js`). Only for white that stays put: sliding and blinking parts are up
  to the player. Pushing sideways overrides it.
- **The race** (`shared/race.js`, key R): the whole room from the foot of Stage 1 to the top of Stage 4-10.
  Everyone is as fast and has the same Grip, whatever their level, and pads pay nothing meanwhile.
  Alone, you race a clock (`PACE`). The server decides the places; the bonus is in climbs of the stage
  (`RACE_CLIMBS`). Never while the guide is on.
- **Hats** (`HATS` in `balance.js`, models in `critter/hats.js`): for fun only, they never make anyone
  better. One draw call each, hidden past `hatDistance`.
- **Reasons to come back** scale with your best stage: three daily quests and a bonus, daily
  rewards and gifts pay in climbs of it (`winsOf`), and time away pays XP for up to 8 hours (`AWAY`).
- **Falling is funny, never a scolding:** the hint while you fall, then SPLAT! and a joke (`game/funny.js`),
  legs that flail and a body that wobbles (`squash` in `creatures.js`). It's all in the matrices: no new
  draw calls. Never two texts over each other.
- **Sound is made in code, no files** (`client/src/audio/`). Your feet (`game/footsteps.js`, yours only) are one calm
  pit-pat, the same on every floor and wall: a sound per floor, notes, thuds and a "shh" were all annoying, so don't bring
  them back. Whatever is heard often stays well under the music, with nothing low and nothing strictly in time (that's
  a drum). A limiter keeps big moments from cracking.
- **Emotes** (`shared/emotes.js`, button beside the jump button, keys G and 1-8): a pose in `critter/poses.js`
  (matrices only: no new draw calls), a sound in `sfx.js`, a face in `icons.js` and a line in a bubble. The
  id goes along with the position (`e`), and the server passes on only ids it knows. They work while
  running, walking and hanging on a wall; climbing on, falling or a new one ends them.
- **The glass holds you back, on touch and on the keyboard** (`can.assist` in `mover.js`). Without it
  keyboard players could not do Stages 14 and 18-20 at all. A jump counts a moment after an edge and
  a moment before landing (`JUMP_GRACE`).
- The server decides everything; the client only sends intents (`net/actions.js`). The server
  checks each position against speed and Grip (`guardClimb`).
- 10 players a room: `MAX_CLIENTS` in `GameRoom.js` and `ROOM_SIZE` in `deploy.yml`.
- **Boxity events** change the game through the knobs in `shared/knobs.js`, and nothing else does. Every
  Win or XP earned in play goes through `earned()`; things bought never do. Keys are permanent, every value
  in a range must work, and Boxity draws all event news: build none here.
- **Boxity may draw banners around popups**: a popup leaves room at both sides and the bottom (`.pp-panel-room` in
  `index.css`), and new popups go through `Panel.jsx`. The game draws no ads of its own.
  The only ads are the shop's two rewarded videos: x2 XP and x2 Wins.
- A token Boxity refuses makes a guest, never the account the client names (`bloxityApi.js`).
- Position updates stay at 10 Hz with interpolation. Never send from `useFrame`.
- After changing `balance.js`, run `node scripts/balance-sim.mjs` to see the pacing. Aim: Stage 10
  after 1.5 to 2 hours, Stage 20 after about 12.
- **It gets harder step by step.** After changing a stage's walls or `cost` (or `mover.js`), run
  `node scripts/difficulty-sim.mjs`, and again with `1 20 24 1 keys`: someone ordinary plays every stage
  at its recommended level, and it counts their falls per climb. Keep it rising: 0 on Stages 1-6, under
  1 up to Stage 12, about 1 on 13-14, 2 on 15, 1-1.5 on 16, under 1 on 17 (made easy on purpose), 2.7 on 18, 3-5 on 19-20, and nobody stuck. (Under 24 tries
  the numbers jump about; use 40 to compare two stages.) It is
  a model of a player, not real ones. (Stage 17's `blink` periods are touchy: 6.25 and 7.5 make it much harder than 7.2; `stay` is how long they're there.)
  Also: change `PERSON` in `server/test/climber.js` once real numbers exist.
- **How a stage gets harder:** one new thing at a time, gentle on the first wall and harder on the next,
  then mixed with older ones (from Stage 16 on). More to watch out for, not less Grip: a straight climb
  of stages 2-10 at their recommended level should leave 20-30% of it.

## Before calling a change done

1. In `client/`: `npm run lint` and `npm run build`. Report chunk sizes that grew.
   In `server/`, if `shared/` or `server/` changed: `npm test`.
2. `npm run preview`, then open `/?debug&offline`. Set the level with
   `__pp.useQuality.getState().setLevel('LOW')` and read `__ppPerf`: `maxCalls`,
   `maxTriangles`, `fps`, `textures`. The offline save is `cl.save.v1` in localStorage.
3. Measure the lobby and a stage with a full room: `__pp.upsertRemotePlayer(id, state)` adds
   pretend players, nine of them.
4. In Chrome DevTools, repeat with CPU 4x slowdown and Fast 4G for load time and stutter. Use
   a fresh browser profile: shaders are cached, so a freeze shows only the first time.
5. Look at it on LOW, with a screenshot.
6. Report the budget table with real numbers. FPS from a fast PC says nothing about a
   low-end device: say which device it came from, and say so if no low-end device was tried.

## Known gaps

Remove each line once it is fixed.

- No low-end phone or PC has been tried yet; every number above comes from a fast laptop.
- `docs/` and `scripts/gen-stages.py` are from older games built on this template.
