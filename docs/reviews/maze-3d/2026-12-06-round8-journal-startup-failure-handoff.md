# Round 8 journal startup-failure correction — builder handoff

Frozen at 2026-12-06T06:08:53.976434+00:00

## Scope

The second independent native journal review reproduced an exhausted reference-source failure: the unsupported MP4 plus aborted WebM fallback left an unresolved `play()` promise, a disabled pair button, an unchanged introductory status and one playing pane. The exact R2 export remains rejected. Its report, browser/source audits and native failure screenshot are retained as exact linked aliases. The first rejected export and its evidence also remain unchanged.

Changes are confined to `public/ai-maze-escape/progress.js`, the journal evidence index in `progress.json`, one focused Node regression test, new exact evidence aliases/index and this handoff. HTML, CSS, game data, capture/comparison intervals, media files, native control declarations, regular refresh behavior and original-source links are unchanged from R2. No game, host, Worker, build, capture-helper or other-game sources were edited by this builder. No browser, renderer profile, capture, publication, commit or full build was performed.

## Corrected startup behavior

- Every comparison `<source>` now has its own failure listener. A failed first candidate does not fail the pair while a compatible alternate remains. Exhausting all potentially playable candidates marks the source unavailable and pauses both panes. Parent video errors use the same terminal path.
- A pair startup attempt has a five-second deadline. Rejected `play()` calls fail promptly even if the other promise never settles. Exhausted sources, exceptions and the deadline all pause both panes, restore the play button and display an explicit failure status. A failed or delayed pane is never announced as resumed.
- Success requires each play promise to resolve with `readyState >= 3`, `paused === false` and no active seek. `canplay`, `playing` and `seeked` events allow readiness to complete within the deadline. The status names the pending startup instead of retaining the old introduction.
- Mode changes, the Pause control and page exit cancel pending startup, clear the deadline and remove its temporary listeners. Removed modes also lose all source/video listeners. Late old promises are ignored and cannot interfere with a newer attempt on the same media element. Page restoration rebuilds comparison controls from the loaded record.
- The 214 R2 evidence entries remain in their original order. Five exact R2 evidence links bring the supplied/rendered list to 219 entries, still within the existing 1,000-entry bounded renderer and complete-JSON fallback. The current-review field keeps R2 rejection separate from this unreviewed correction.

## Red / green focused regression

The actual journal script runs in `node:vm` with controlled DOM/media events and a fake clock. No browser or native decoder is simulated as evidence of actual playback. The final 13 cases cover source exhaustion before/during startup; a valid alternate after first-source failure; unresolved promises and unready media; late readiness; immediate rejection; mode changes, Pause and page exit; listener removal; subsequent valid sequences; same-mode retry with old promises; and page restoration.

Commands:

```sh
MAZE_JOURNAL_TEST_SOURCE=/workspace/scratch/8fc9c3a71c3f/round8-journal-export-r2/maze/progress.js node --test tests/phase3/maze-journal-comparison-startup.test.cjs
node --test tests/phase3/maze-journal-comparison-startup.test.cjs
node --check public/ai-maze-escape/progress.js
```

```json
{
  "redBaseline": {
    "source": "/workspace/scratch/8fc9c3a71c3f/round8-journal-export-r2/maze/progress.js",
    "tests": 13,
    "pass": 1,
    "fail": 12,
    "exitCode": 1
  },
  "correctedSource": {
    "tests": 13,
    "pass": 13,
    "fail": 0,
    "exitCode": 0
  },
  "javascriptSyntax": "passed",
  "historicalAuditEntriesPreserved": 214,
  "currentAuditEntries": 219,
  "allReferencedLocalEvidenceExists": 217,
  "htmlCssAndNonAuditEvidenceDataUnchangedFromR2": true,
  "immutableExports": [
    {
      "directory": "/workspace/scratch/8fc9c3a71c3f/round8-journal-export",
      "files": 231,
      "unchanged": true
    },
    {
      "directory": "/workspace/scratch/8fc9c3a71c3f/round8-journal-export-r2",
      "files": 238,
      "unchanged": true
    }
  ],
  "nativeBrowserUsed": false
}
```

## Independent native recheck required

Export the same captured Round 8 resonance runtime plus these corrected journal/evidence files to a new R3 directory. Do not modify either prior export. In native Chromium, repeat the aborted WebM/unsupported MP4 case, an unresolved or stalled start through the explicit five-second deadline, and recovery to a valid comparison. Confirm both panes pause, the button becomes usable, failure text replaces startup text, successful fallback remains functional, and mode changes prevent old events from disturbing the current pair. Existing R2 successes belong to their exact R2 hashes; this builder does not transfer native UI acceptance to changed bytes.

No new game-quality, commercial-comparison, animation-smoothness, listening, target-GPU, long-run reliability or publication approval is made.

## Frozen delivery files

| Path | Bytes | SHA-256 |
|---|---:|---|
| `public/ai-maze-escape/progress.html` | 15051 | `7b4e37a8754d59e18df602f2a3d9df1bcdcb9d71ca1f1b058052b593e1924d98` |
| `public/ai-maze-escape/progress.css` | 21386 | `e4758fe2d4f31f66fd9e9c42b3ea58ce680796192275d6ba1b2f3947b301d4d0` |
| `public/ai-maze-escape/progress.js` | 24686 | `04b5fcb7f05914315f5abf6f14ba151a4c8f572ef5ca7b54eb2fd3955a3ba93e` |
| `public/ai-maze-escape/progress.json` | 192878 | `892d21a5ffd373f04bcf7db2f4678a159307d645d3dee28e0b997131fd77f505` |
| `tests/phase3/maze-journal-comparison-startup.test.cjs` | 14026 | `d405c55a3db4b42964ca65a8abf08c30cf7d696edbdc1d0798ce000f1f2fcefe` |
| `evidence/maze-3d/captures/round8-journal-r2-independent-rejected.md` | 11688 | `1d6a609ca9dc386304468d2fab407a6cb24b3dee53b9592ef1ac586d98690234` |
| `evidence/maze-3d/captures/round8-journal-r2-browser-audit.json` | 65482 | `188ee5f95e1c5037b7726ccbd5d03e109f02823827b96ddb2537c53b906eab0d` |
| `evidence/maze-3d/captures/round8-journal-r2-source-audit.json` | 2304 | `7bbb7733217ce98d3eb13cd6a8acb1dd01cee8163963515ddb6b88bf3dd198c6` |
| `evidence/maze-3d/captures/round8-journal-r2-missing-copy-failure.png` | 276409 | `e34b9e91ed12f2bc0d9d4ffe2ca1eb75ccb2a80148df200b10008e32f2331b4e` |
| `evidence/maze-3d/captures/round8-journal-r2-review-aliases.json` | 1728 | `f3f0f5a43e0741c1235415a2b4841dce8efa802ed2b0abcd9157f6789e866c29` |
