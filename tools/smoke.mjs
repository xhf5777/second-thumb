import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  cards, json, mount, release, temporary, withReader, writeJSON,
} from './lab.mjs';
import { demo, exportRecord, invoke, lookup, pins, prove, receiptName } from './proof.mjs';

// Phrases from the symptom or instructions, separate from the routing terms.
const phrases = {
  'before-first-move': 'overlay releases',
  'capture-transfer': 'retired owner',
  'shared-pad': 'Boolean',
  'split-release': 'non-primary',
  'interrupted-stream': 'matching pointerup',
  'focus-reset': 'visibilitychange',
  'held-key': 'shared flag',
  'capture-refused': 'failed request',
};

const pin = pins(release);
const record = join(release, receiptName);
await temporary(async home => {
  const config = mount(home, release, pin);
  const fresh = join(home, 'new.receipt.json');
  await withReader(home, config, async call => {
    const { results } = await call('knolo_verify');
    assert.equal(results.length, 1);
    assert.equal(results[0].valid, true);
    assert.equal(results[0].byteSha256, pin.sha256);
    assert.equal(results[0].stateRoot, pin.stateRoot);
    const { mounts } = await call('knolo_status');
    assert.deepEqual(mounts, [{ imageId: 'skills', stateRoot: pin.stateRoot, source: 'local', status: 'ready' }]);

    const ids = new Set();
    for (const key of Object.keys(cards)) {
      const note = await lookup(call, pin, key);
      const alt = await lookup(call, pin, key, phrases[key]);
      assert.equal(note.objectId, alt.objectId);
      ids.add(note.objectId);
      if (key === demo) {
        assert.equal(json(record).receipt.returned[0].objectId, note.objectId);
        exportRecord(home, config, note, fresh);
      }
      console.log('Two searches and full text OK:', key);
    }
    assert.equal(ids.size, 8);
    const empty = await call('knolo_search', { query: 'wombat satellites', limit: 1 });
    assert.deepEqual(empty.hits, []);
  });
  await prove(fresh, release, pin, cards[demo]);
  console.log('Fresh redacted receipt replayed and cited away from the publisher and reader.');
});

await temporary(async home => {
  const original = join(release, 'skills.v5');
  const badImage = join(home, 'changed.v5');
  const changed = join(home, 'changed.json');
  const bytes = readFileSync(original);
  bytes[Math.floor(bytes.length / 2)] ^= 1;
  writeFileSync(badImage, bytes);
  const wrongPolicy = json(record);
  wrongPolicy.policy.rules[0].effect = 'deny';
  writeJSON(changed, wrongPolicy);
  for (const command of ['verify', 'cite']) {
    assert.throws(() => invoke(home, command, record, badImage), /cli receipt failed/);
    assert.throws(() => invoke(home, command, changed, original), /cli receipt failed/);
  }
  console.log('An unrelated search returned zero hits. Both commands rejected changed image and policy.');
});
