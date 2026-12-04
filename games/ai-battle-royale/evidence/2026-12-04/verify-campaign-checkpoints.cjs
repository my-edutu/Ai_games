'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../..');
const { BattleRoyaleRuntime } = require(path.join(root, 'dist/games/ai-battle-royale/src/runtime.js'));
const directory = path.join(__dirname, 'campaign');
const checkpoints = {};
for (const name of ['match-6-final', 'match-24-final', 'match-25-countdown']) {
  const checkpoint = JSON.parse(fs.readFileSync(path.join(directory, `${name}.json`), 'utf8')).authority;
  const restored = BattleRoyaleRuntime.restore(checkpoint);
  assert.deepEqual(restored.checkpoint(), checkpoint);
  const { competition: ignored, ...authorityPublic } = JSON.parse(fs.readFileSync(path.join(directory, `${name}-public.json`), 'utf8'));
  assert.deepEqual(restored.snapshot(), authorityPublic);
  checkpoints[name] = checkpoint;
  console.log(JSON.stringify({ name, checkpointChecksum: checkpoint.checksum, exactCheckpoint: true, exactPublicSnapshot: true }));
}
const continuation = BattleRoyaleRuntime.restore(checkpoints['match-24-final']);
for (let tick = 0; tick < 160; tick++) continuation.step();
assert.deepEqual(continuation.checkpoint(), checkpoints['match-25-countdown']);
console.log(JSON.stringify({ continuation: 'match-24-final plus 160 steps equals saved match-25-countdown', exact: true }));
