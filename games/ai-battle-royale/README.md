# LAST LIGHT — AI Battle Royale

Game 6 is an autonomous, original 3D battle royale for spectators. Twelve combatants loot, navigate cover, engage visible enemies and evade a shrinking storm on Cinder Coast. The last survivor wins; simultaneous elimination produces a draw. Results lead into an automatic next match.

## Run

Use **Node.js 24 or newer for the persistent Battle Royale host**. Its single-host writer lease uses the built-in SQLite transaction API. This requirement applies to this game’s persistent host; other catalogue games retain their existing runtime requirements.

```sh
npm ci
npm run royale:stream
```

- Spectator game: `http://localhost:4177/royale/`
- Live development review: `http://localhost:4177/royale/dev/`
- Health: `/royale/health`; immutable view: `/royale/state`; competition records: `/royale/competition`.
- Optional host configuration: `PORT`, `ROYALE_SEED`, `ROYALE_STATE_DIR`. The CLI persists paired game/competition checkpoints in `games/ai-battle-royale/.state/` by default. Set `ROYALE_EPHEMERAL=1` for disposable development sessions. There are no paid services or external asset requests.

```sh
npm run test:royale
npm run test:royale:browser
npm run royale:headless
node scripts/record-battle-royale-session.cjs --out=/absolute/evidence-directory --matches=2
```

Private evidence page: <https://last-light-gauntlet-20261204.mvplabx.chatgpt.site>. The hosted checkpoint views are recorded, held results, not a live stream.

## Watch

Director chooses active fights. Follow locks a contender. Tactical shows the arena and storm. Select a roster entry or use the next-contender button / Right arrow. Drag the arena to orbit; scroll to change distance. H toggles a clean broadcast feed; M toggles sound. Settings offer reduced camera movement and lower graphics load. Audio begins only after a user gesture. Software graphics automatically use a lower-load tier with simpler lit materials and reduced rendering resolution. High quality restores the original PBR materials. Sustained software-render performance is currently inadequate in the review environment; a hardware-accelerated browser still requires target-device verification.

All controls affect presentation only. The server advances fixed logical ticks independently of browser frame rate, audio, cameras and viewer connection. No control allows a spectator to change a result.

Championships score six fully observed matches: one point per elimination and 6/3/1 placement points. Four championships form a season. Equal points share ranks and titles. The standings panel switches between championship and season totals. Careers and directed elimination rivalries carry across matches and host restarts. Incomplete observation is disclosed and excluded from title scoring; missing matches never become invented defeats.

The server keeps two atomic checksummed checkpoint generations, validates game and competition together, and refuses a second writer. A corrupt newest generation can fall back to its verified predecessor. If both fail, startup stops rather than silently resetting careers. This is local-filesystem, single-host durability; external storage authentication and distributed leadership are not implemented. Earlier unpublished `writer.lock`/`writer.reclaim` artifacts are deliberately rejected: stop and verify the old process before a cold migration. Do not remove `writer.sqlite` while any host may hold it.

## Current scope

The game includes a complete playable-by-AI loop, original procedural environment and articulated combatants, four weapon behaviors, health/shields, finite medkits, loot, cover/LOS, match results, renderer reconnection, checkpoint serialization/validation and seeded replay tests. Weapon magazines replenish on reload without a finite reserve. The world uses planar movement with solid rectangular structures; traversable building interiors, jumping, vehicles and multiplayer human control are not implemented.

This continues the existing Game 6 candidate from PR #57 in an isolated worktree. It has **not been demonstrated to beat Fortnite, Apex Legends or PUBG**, and it is not certified for production livestream operation. See `GAUNTLET_2026-12-04.md`, `PRODUCTION_READINESS.md` and the development progress page for evidence and gaps. An exception-free renderer can still stall: host health is not a video freshness or broadcasting guarantee.
