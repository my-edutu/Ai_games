# Contact-aware bounded camera prediction

New checkpoint after rejected native source `7d72759` and failure handoff `076bd67`; neither source object nor masked packet will be replaced.

## Concrete native regression

Ballast sequence 106 records tick 39, phase 0, an unsettled approach, 392 candidate evaluations and 2807.2 ms CPU. Sequence 116 records actual progress 1, yet 394 candidates and three future flags remain. Original public history, phases and positions are retained in `maze-visibility-r1-ballast-observations.json`.

## Red-first repair sequence

1. Write tests for physical contact gating, no prediction after actual completion and a strict future-query budget. Run these against the failed source only after the journal native slot is released.
2. Gate only translated hero/glove prediction by the actual rendered glove–anchor distance and approach state. Keep accepted actual handles/route eligible before contact. Predict remaining witnessed translation, not the already played historical edge. All actual current body/hand/guardian rays remain unchanged.
3. Separate inexpensive current-safety candidate checks from the bounded number of expensive full predictions. Prune a candidate once its current coverage is already worse than the best. An unavailable prediction cannot by itself drive an emergency high camera. Preserve its real nonzero diagnostic.
4. Reuse the already checked chosen shot when an eased current eye is obstructed; avoid a second full exhaustive future search. Keep physical body fit and every functional post opaque.
5. Exercise actual tick-39 approach plus settled tick-40 and query budgets, then freeze and request a new ordinary capture slot. No visual self-approval.

Heavy checks/builds/native work stay paused during journal playback.
