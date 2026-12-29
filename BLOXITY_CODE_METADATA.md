---
canDie: false
hasScore: true
---

# PorePop! Removes Blackheads ASMR: Bloxity integration

A calm face spa for one player: clear a client's blackheads with nine tools, earn coins, take the next
client. Nobody dies and there is no game over. The only clock is in the Rush, a minute for points.

(The source also holds the game before this one, +1 Centipede Legs. It isn't in the client build, and the
server runs its rooms, leaderboards and event knobs only under that game's id: `isCentipede` in
`server/src/bloxityEnv.js`.)

## Screens

`gameplay` and `panel` (a menu is open), declared with `ads.declareScreens` right after `init()`
(`client/src/pore/platform.js`). Both say `show: false`: no banner ads anywhere. No rewarded ads either.

The top left corner is left free on every screen for the site's logos (`--logo-w`, `--logo-h` in
`client/src/pore/pore.css`).

## Server

HTTP only, no rooms: `GET /health`, and `POST /api/spa/score` / `GET /api/spa/boards` for the leaderboards
(`server/src/spaBoards.js`). The game plays on without it. When it doesn't answer, the client asks the
matchmaker for a place once (`net.resolveEndpoint`), which starts a sleeping server, and tries again.

## Leaderboards

Every 20 s the server sends signed-in players' changed scores to
`POST {api}/v1/leaderboards/hosted/{BLOXITY_GAME_ID}/report` as `legion_<userId>`.

| Board   | Label         | Score                    | Format  |
|---------|---------------|--------------------------|---------|
| `rush`  | Best Rush     | best points in one Rush  | number  |
| `stars` | Glow Stars    | stars earned altogether  | number  |
| `pores` | Pores Emptied | pores emptied altogether | compact |

All are `order: desc`, `mode: best`, `reset: none`. The game runs on the player's device, so a score is a
claim, kept within what a person can do; it isn't cheat-proof.

## Purchases, events, emotes, avatars

None. Everything is bought with coins earned by playing.

## Server environment

| Variable               | Purpose                                                         |
|------------------------|-----------------------------------------------------------------|
| `BLOXITY_REPORT_TOKEN` | Token for reporting the leaderboards (none set = not reported)  |
| `BLOXITY_GAME_ID`      | Hosted game id (default `porepop-remove-blackheads-asmr`)       |
| `MONGODB_URI`          | Database for the leaderboards (SQLite without)                  |
| `BLOXITY_API_URL` etc. | Platform URLs; production defaults (`server/src/bloxityEnv.js`) |
