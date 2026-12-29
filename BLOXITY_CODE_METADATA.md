---
canDie: false
hasScore: true
---

# +1 Centipede Legs: Boxity integration

The player cannot die: there is no death or game-over screen. You are a centipede with
your Bloxity avatar's head. Every step gives XP, every level two more legs and more Grip,
and Grip decides how far up the walls of the twenty stages you can climb before you slip.
WIN pads at the top of each stage pay Wins and send you home; Wins buy everything there is. The
glowing floor of Stages 7 and 15 sends you back to the start of that stage, and you simply go
again. Every climb starts at Stage 1. Anyone in the lobby can
call a race up the first stages, in which everybody is just as fast.

Rooms hold 10 players (`MAX_CLIENTS` in `server/src/rooms/GameRoom.js`, `ROOM_SIZE` in
`.github/workflows/deploy.yml`, sent as `roomSize`: keep them the same). How many rooms a pod takes is Boxity's
to decide; no seat cap is sent.

## Screens

`gameplay` (climbing, training, the lobby) and `panel` (a menu is open), declared with
`ads.declareScreens` right after `init()` (`client/src/bloxity/integration.js`). Both say
`show: false`: this game wants no banner ads anywhere. Rewarded videos (below) are its only ads.

## Events

The game server declares the knobs in `shared/knobs.js` when it starts and follows the live
values (`server/src/events.js`). Every client hears them on joining and on every change (`knobs`).
The game shows nothing about events itself.

| Knob             | Range         | What it does                                                     |
|------------------|---------------|------------------------------------------------------------------|
| `winsMultiplier` | 1-3 step 0.5  | Wins from WIN pads, races, quests, dailies and gifts             |
| `xpMultiplier`   | 1-3 step 0.5  | XP of every step, and of time away                               |
| `gripBoost`      | 1-1.5 step 0.1| Grip of everyone, except in races                                |
| `bubbleRush`     | 1-3 step 0.5  | How often a bubble comes by on a treadmill                       |
| `skyColor`       | colour        | The sky                                                          |
| `fogColor`       | colour        | The horizon and the haze                                         |
| `fogDensity`     | 0-1 step 0.1  | How near the haze starts (at 1, about half as far as usual)      |

Things bought are never multiplied. Not declared, because the game can't do them on every device
or they'd break the climbs: weather, time of day, light, run speed, jump, gravity.

## Emotes

A centipede can't play Boxity's human emotes, so each one picked in Boxity's menu plays the closest
of the game's own eight (`client/src/bloxity/emotes.js`, by the names from `/v1/avatar/emotes`).
Ids that aren't on that list do nothing.

## Leaderboards

Scores are reported by the **game server**, never by the client
(`server/src/bloxityLeaderboards.js`, `BLOXITY_LEADERBOARDS`). Every ~20 s and when a
player leaves, each pod sends the changed scores of its verified players to
`POST {api}/v1/leaderboards/hosted/{BLOXITY_GAME_ID}/report` as `legion_<userId>`.

| Board      | Label          | Score                                | Format  |
|------------|----------------|--------------------------------------|---------|
| `rebirths` | Rebirths       | `profile.rebirths`                   | number  |
| `wins`     | Total Wins     | `profile.stats.totalWins`            | compact |
| `playtime` | Minutes Played | `floor(profile.stats.playtime / 60)` | number  |

All three are `order: desc`, `mode: best`, `reset: none`.

## Purchases

None. Everything in the game is bought with Wins, which are earned by playing (`PRODUCTS` and
`BODIES` in `shared/balance.js`): no Gems products, no purchase webhook.

## Rewarded ads

Two in the shop (x2 XP and x2 Wins for 3 minutes), shown only where the SDK says a
rewarded ad is available. The client sends `adReward { placement, rewardToken }`; the
server verifies the token with `POST {api}/v1/ads/reward/verify` before granting anything.

## Open Rooms

Each pod reports its rooms every 2 s to `POST {MATCHMAKER_REPORT_URL}/{BLOXITY_GAME_ID}/rooms`
(`server/src/legionRoomReporter.js`, installed after `listen()`), so they show under
"Open Rooms" on the game page. The client joins `?roomId=` when it starts and falls back
to normal matchmaking if that room is gone or full.

## Avatars

Only the head of the avatar is used, on the front of the centipede: the skin with its face,
plus hair, hat and mask. The legs take the colour of the trousers.
`client/src/game/critter/heads.js` downloads the parts and bakes them into one mesh with one
texture per player (256 px on LOW, 512 px above), so a head is one draw call whatever it
wears. An item with more than 4,000 triangles isn't worn. A player wearing an uploaded
character (`characterId`) gets that character's head via `avatar.getCharacter()` /
`getCharacterFor()`, with hair and hats fitted by `characterAccessoryMatrix`. Until a head
has loaded, and if its download fails, a plain block head is shown.

## Server environment

| Variable                | Purpose                                                       |
|-------------------------|---------------------------------------------------------------|
| `BLOXITY_REPORT_TOKEN`  | Token for leaderboards, rooms and events (none set = none of them) |
| `MATCHMAKER_REPORT_URL` | Where the Open Rooms reporter posts (injected by Boxity hosting) |
| `BLOXITY_GAME_ID`       | Hosted game id for reports (default `1-centipede-legs`)              |
| `MONGODB_URI`           | Shared database for profiles (SQLite without)                 |
| `BLOXITY_API_URL` etc.  | Platform URLs; production defaults (`server/src/bloxityEnv.js`) |
