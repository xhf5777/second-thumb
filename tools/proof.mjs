import assert from 'node:assert/strict';
import { copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hash, json, read, root, ref, tool, temporary, cards } from './lab.mjs';

export const demo = 'before-first-move';
export const receiptName = 'pending.receipt.json';

export function pins(dir) {
  const p = json(join(dir, 'pin.json'));
  assert.equal(p.ref, ref);
  assert.match(p.stateRoot, /^sha256-[0-9a-f]{64}$/);
  assert.equal(hash(join(dir, 'skills.v5')), p.sha256, 'image differs from the pin');
  assert.deepEqual(Object.keys(p.sources).sort(), Object.keys(cards).sort());
  for (const key of Object.keys(cards)) {
    assert.equal(hash(join(root, 'skills', key, 'SKILL.md')), p.sources[key], key);
  }
  return p;
}

export async function lookup(call, pin, key, query = cards[key]) {
  assert(Object.hasOwn(cards, key));
  const { hits } = await call('knolo_search', { query, limit: 1 });
  assert.equal(hits.length, 1, query);
  const { imageId, stateRoot, objectId, receiptId } = hits[0];
  assert.equal(imageId, 'skills');
  assert.equal(stateRoot, pin.stateRoot);
  assert.match(receiptId, /^qr_[a-z0-9]+$/);
  const chunk = await call('knolo_get', { imageId, stateRoot, objectId });
  assert.equal(chunk.objectId, objectId);
  assert.equal(chunk.stateRoot, stateRoot);
  assert.equal(chunk.kind, 'chunk');
  const file = 'skills/' + key + '/SKILL.md';
  const [locator, ...body] = chunk.content.split('\n\n');
  assert.equal(locator.split('\n')[0], 'source: ' + file, query);
  assert.equal(body.join('\n\n').trimEnd(), read(join(root, file)).trimEnd(), 'missing source text');
  return { query, receiptId, objectId, content: chunk.content };
}

export function exportRecord(home, config, result, dest) {
  const log = JSON.parse(tool(home, 'cli', 'receipt', 'export', result.receiptId, '--config',
    config, '--pack-ref', ref, '--out', dest, '--redact'));
  assert(log.ok && log.redactedCaller);
  const r = json(dest);
  assert.equal(r.receipt.query, result.query);
  assert.equal(r.receipt.receiptId, result.receiptId);
  assert.deepEqual(r.receipt.queryResult.hits, [{ objectId: result.objectId, kind: 'chunk' }]);
  assert(!readFileSync(dest).includes(Buffer.from(home)));
}

export function invoke(home, command, record, image) {
  return tool(home, 'cli', 'receipt', command, record, '--pack', image);
}

// Copy only the portable pair to a third, empty location. No mount or audit directory.
export async function prove(record, dir, pin, expectedQuery) {
  const data = json(record);
  assert.deepEqual(data.pack, { reference: pin.ref, byteSha256: pin.sha256, stateRoot: pin.stateRoot });
  assert.equal(data.receipt.query, expectedQuery);
  assert.equal(data.receipt.hitCount, 1);
  assert.deepEqual(data.policy, json(join(dir, 'policy.json')));
  assert.equal(data.redacted.caller, true);
  return temporary(async home => {
    const r = join(home, 'check.json'), file = join(home, 'skills.v5');
    copyFileSync(join(dir, 'skills.v5'), file);
    copyFileSync(record, r);
    const verify = invoke(home, 'verify', r, file);
    const cite = invoke(home, 'cite', r, file);
    const v = JSON.parse(verify), c = JSON.parse(cite);
    assert(v.ok && v.redactedCaller);
    assert.equal(v.integrity, 'record-and-replay');
    assert.equal(v.decision, 'allow');
    assert.equal(v.principal, 'box:reader');
    assert.equal(v.receiptId, data.receipt.receiptId);
    assert.equal(v.byteSha256, pin.sha256);
    assert.equal(v.stateRoot, pin.stateRoot);
    assert.deepEqual(c.pack, data.pack);
    assert.equal(c.version, 'knolo-verified-answer-v1');
    assert.equal(c.bundleSha256, 'sha256-' + hash(r));
    return { verify, cite };
  });
}
