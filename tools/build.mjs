import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, cards, hash, json, mount, release, temporary, withReader, writeJSON } from './lab.mjs';
import { demo, exportRecord, lookup, prove, receiptName } from './proof.mjs';

const args = process.argv.slice(2);
assert(!args.length || (args.length === 2 && args[0] === '--out' && args[1]),
  'Usage: node tools/build.mjs [--out NEW_DIRECTORY]');
const dest = args.length ? resolve(args[1]) : release;
if (args.length) mkdirSync(dest); // refuse to replace a published receipt
await temporary(async home => {
  const { file, policy, pin } = build(home);
  if (!args.length) {
    assert.deepEqual(pin, json(join(dest, 'pin.json')));
    assert.deepEqual(json(policy), json(join(dest, 'policy.json')));
    assert.equal(hash(join(dest, 'skills.v5')), pin.sha256);
    console.log('Rebuilt all eight notes. Image bytes, state root and policy match.');
    return;
  }
  copyFileSync(file, join(dest, 'skills.v5'));
  copyFileSync(policy, join(dest, 'policy.json'));
  writeJSON(join(dest, 'pin.json'), pin);
  const record = join(dest, receiptName);
  await temporary(async consumer => {
    const config = mount(consumer, dest, pin);
    await withReader(consumer, config, async call => {
      const result = await lookup(call, pin, demo);
      exportRecord(consumer, config, result, record);
    });
  });
  const out = await prove(record, dest, pin, cards[demo]);
  for (const [name, text] of Object.entries(out)) writeFileSync(join(dest, name + '.txt'), text + '\n');
  console.log(pin.sha256, pin.stateRoot);
});
