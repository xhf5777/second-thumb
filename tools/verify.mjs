import assert from 'node:assert/strict';
import { join } from 'node:path';
import { cards, read, release } from './lab.mjs';
import { demo, pins, prove, receiptName } from './proof.mjs';

const pin = pins(release);
const proof = await prove(join(release, receiptName), release, pin, cards[demo]);
for (const [command, text] of Object.entries(proof)) {
  assert.equal(text + '\n', read(join(release, command + '.txt')));
  console.log(text);
}
