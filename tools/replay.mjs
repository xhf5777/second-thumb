import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import trace from '../lib/trace.js';
import { cards, mount, release, temporary, withReader } from './lab.mjs';
import { exportRecord, lookup, pins, prove } from './proof.mjs';

async function main() {
  const args = process.argv.slice(2);
  if (!args[0] || args.length > 2 || (args.length === 2 && args[1] !== '--explain')) {
    throw new Error('Usage: node tools/replay.mjs TRACE.json [--explain]');
  }
  const file = statSync(args[0]);
  if (!file.isFile() || file.size > trace.maxBytes) throw new Error('Use a regular file up to 64 KiB.');
  const raw = readFileSync(args[0], 'utf8');
  let data;
  try { data = JSON.parse(raw); } catch { throw new Error('Invalid JSON.'); }
  const { first, rows } = trace.replay(data);
  console.log('Step   Event       Expected   Seen');
  for (const { number, step, expected, match } of rows) {
    console.log(String(number).padStart(4), ' ', step.type.padEnd(11), expected.padEnd(10), step.seen, match ? '' : '*');
  }
  if (!first) return console.log('All outputs agree with the reference policy.');
  console.log('First difference at step ' + first.number + '.');
  if (!first.note) return console.log('No matching guide. Check the recorded outputs and initial state.');
  console.log('Related guide: skills/' + first.note + '/SKILL.md');
  if (args[1] !== '--explain') return;

  const pin = pins(release);
  await temporary(async home => {
    const config = mount(home, release, pin);
    const record = join(home, 'trace.receipt.json');
    const result = await withReader(home, config, call => lookup(call, pin, first.note));
    exportRecord(home, config, result, record);
    const proof = await prove(record, release, pin, cards[first.note]);
    console.log('\n' + result.content + '\n');
    console.log('Verified the lookup for "' + result.query + '".');
    console.log('The receipt covers the retrieval. Test the proposed fix in the target browser.');
    console.log(proof.cite);
  });
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
