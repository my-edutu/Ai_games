# Technical architecture

`src/runtime.ts` owns gameplay. `src/world.ts` owns authoritative map/solid geometry. The runtime consumes public shared NamedRng and checksum interfaces only. It is independent of Three.js, browser, audio and providers.

The runtime advances at 20 fixed logical ticks per second. Its serializable state includes named RNG streams, configuration/version, match lifecycle, actors, loot and bounded events. Checkpoints validate schema, checksum and invariants before continuation. A checksum detects corruption and is not an authentication signature for untrusted external storage.

`scripts/serve-battle-royale-stream.cjs` hosts one authority, one competition ledger, a fixed-step timer, cached snapshots and allowlisted static assets. `/royale/state` adds the ledger’s separately checksummed `competition` projection to the game snapshot; the original game checksum continues to cover its original game payload. `/royale/competition` exposes the ledger projection alone. `/royale/health` reports authority and durability state, not browser output freshness.

The authority checkpoint is schema version 2, `last-light-authority-2`. Public game snapshots retain schema version 1 and explicitly expose `authorityVersion`. Version 1 authority checkpoints are rejected. Policies receive a projected immutable observation, decisions resolve before movement, and same-tick pickups/damage use canonical resolution. Shot events preserve hit/miss and shot-time origin/aim/end points.

`public/ai-battle-royale/app.js` owns scene, cameras, interpolation, HUD, events and polling. `world.js`, `characters.js` and `audio.js` own their respective presentation resources. Pinned Three ESM is served locally; the game has no CDN runtime dependency. `/royale/dev/` refreshes evidence separately from spectator UI.

`src/competition.ts` consumes authority snapshots without changing combat. It retains 12 careers, 24 recent matches, four recent championship records and at most 66 rivalry pairs. Championships contain six fully observed matches; four championships form a season. Equal-score ties share titles. Unknown/missing observation is explicit and never fabricated as history.

The CLI persists an atomic envelope containing authority and competition checkpoints every 100 ticks and at lifecycle boundaries. Restore requires a nonempty ledger observation and the exact same authority match/tick/checksum, roster and retained-event facts. `scripts/lib/royale-durability.cjs` holds one SQLite exclusive transaction for local writer ownership on Node 24+, while alternating two fsynced JSON generations. Process death releases the operating-system lock. A valid older slot is a disclosed fallback; two invalid slots stop recovery. Pending writes coalesce to one newest state. Host startup failure and idempotent shutdown close ownership even after errors. The unpublished old directory-lock protocol requires a cold migration and is never ignored.

An authority exception attempts bounded restoration of the latest paired verified checkpoint before quarantine. It never invents a winner. Restoring can rewind a few seconds, which the presentation explicitly resets; repeated deterministic failure quarantines. Authenticated operator controls, distributed leases, output-process watchdogs and provider broadcast integration remain outside this host.

## Reviewed presentation boundaries

Render health is independent of network health. Exceptions have a bounded reconstruction budget; failed/context-lost views cannot publish an advancing winner overlay. Late fetch and JSON responses are fenced by lifecycle generation, and teardown aborts pending work. BFCache restoration builds a fresh presentation. Backward ticks reset interpolation/event/audio/director continuity.

Bundled fonts load before initial scene labels with a bounded three-second fallback. Late font readiness is lifecycle-fenced, including BFCache restoration. Character gait consumes interpolated presentation positions, with world-space stance contacts and bounded discontinuity handling. The read-only director scores actual public action with a minimum dwell, while manual follow retains its selected living competitor. These boundaries do not establish cinematic or animation quality.

The low graphics tier shares cached Lambert replacements while preserving the original Standard materials and owner-managed textures. Quality restoration and world/context/navigation teardown restore originals before disposing replacements. This reduces shader cost without changing the authority or geometry; it does not establish a sustained performance pass.
