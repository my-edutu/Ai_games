# Production readiness

Status: **development candidate under Gauntlet review; not production ready; commercial visual benchmark not won.**

Implemented scope is described in README and evidenced in `GAUNTLET_2026-12-04.md` and its retained independent reports. Tests certify only the specific behaviors they exercise.

## Open gates and owners

| Gate | Owner | Closure evidence |
|---|---|---|
| Commercial character/world/motion quality | Art and independent visual critics | Equivalent real gameplay captures and documented comparative wins |
| Full-match observer quality and accessibility | Presentation owner | Complete representative recordings, desktop/phone inspection, human comprehension |
| Target-device frame/memory cost | Performance owner | Declared hardware profiles and sustained frame/resource reports |
| Durable host recovery and writer exclusivity | Runtime/operations owner | Local single-host crash/restart and lease drills passed; deployed filesystem and distributed operation remain unverified |
| Real livestream output and optional-service failure | Broadcast owner | OBS/encoding/provider output validation and degradation evidence |
| Elapsed production operation | Release owner | Required 72-hour soak and seven-day canary evidence |

None of these gates may be marked complete solely because a test suite passes. A result screen proves a simulation outcome, not readiness certification.

## Rollout and rollback

The isolated feature branch adds Game 6 without changing adjacent game authority. Run the dedicated host on a separate port for review. Stop that host to roll back the preview; revert the feature commit to remove it. The new host requires Node 24+ and authority checkpoint schema version 2; version 1 is rejected. Preserve old state and stop the old host before cold migration. The local SQLite file coordinates a writer and must never be deleted while held. The private progress page is a separate evidence publication; no provider livestream or shared game deployment is implied.
