import test from 'node:test';
import assert from 'node:assert/strict';
import trace from '../lib/trace.js';
import { json, root, cards } from '../tools/lab.mjs';
import { join } from 'node:path';
import '../tools/examples.mjs';

const make = steps => ({ version: 1, steps });
const down = (id, pad = 'port', captured = true) => ({ type: 'down', id, pad, captured });
const move = (id, captured) => ({ type: 'move', id, captured });
const up = id => ({ type: 'up', id });
const got = (id, pad = 'port') => ({ type: 'got', id, pad });
const lost = (id, pad = 'port', captured = false) => ({ type: 'lost', id, pad, captured });
const key = (code = 'KeyA', repeat = false) => ({ type: 'keydown', code, repeat });
const release = (code = 'KeyA') => ({ type: 'keyup', code });
const one = type => ({ type });
const star = 'starboard';
const shots = Object.keys(cards);
const expectedStep = [4, 5, 3, 3, 3, 3, 4, 2];

test('each fixture routes by its first symptom, even with different contact IDs', () => {
  shots.forEach((id, i) => {
    const file = json(join(root, 'examples', id + '.json'));
    const copy = structuredClone(file);
    const r = trace.replay(file);
    assert.equal(r.first.note, id);
    assert.equal(r.first.number, expectedStep[i]);
    assert.deepEqual(file, copy);
    const renamed = file.steps.map(e => 'id' in e ? { ...e, id: 79 - e.id } : e);
    assert.equal(trace.replay(make(renamed)).first.note, id);
    const corrected = r.rows.map(row => ({ ...row.step, seen: row.expected }));
    assert.equal(trace.replay(make(corrected)).first, null);
  });
});

test('unclassified differences keep the diagnosis open', () => {
  const r = trace.replay(make([{ ...up(7), seen: 'P' }]));
  assert.equal(r.first.number, 1);
  assert.equal(r.first.note, null);
});

test('got followed by uncaptured movement selects the active-capture guide', () => {
  const steps = [down(1), got(1), move(1, false)].map(e => ({ ...e, seen: 'P' }));
  assert.equal(trace.replay(make(steps)).first.note, 'capture-transfer');
});

function assess(inputs, expected) {
  const r = trace.replay(make(inputs.map((e, i) => ({ ...e, seen: expected[i] }))));
  assert.equal(r.first, null, JSON.stringify(r.first));
}

test('lost after re-capture, wrong pad, retired IDs and repeated terminal events', () => {
  assess([down(0), got(0), lost(0, 'port', true), lost(0, star), up(0), down(0, star),
    lost(0), up(0), up(0), lost(0, star)], ['P', 'P', 'P', 'P', '-', 'S', 'S', '-', '-', '-']);
});

test('all reset boundaries require resume and a fresh press', () => {
  for (const why of ['blur', 'pause', 'pagehide', 'hidden']) {
    assess([down(8, star), key(), one(why), one(why), down(8), key(), one('resume'), key('KeyA', true),
      release(), up(8), key(), down(9, star)], ['S', 'PS', '-', '-', '-', '-', '-', '-', '-', '-', 'P', 'PS']);
  }
});

test('rejected capture, stray ups, overlapping keyboard and fingers', () => {
  assess([down(7), down(8, star, false), up(8), up(9), key(), down(1), up(7), release(),
    down(2, star), up(1), up(2)], ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'PS', 'S', '-']);
});

test('reject unknown fields, arbitrary text, invalid values, sparse and unbounded traces', () => {
  const ok = { ...down(0), seen: 'P' };
  const no = x => assert.throws(() => trace.replay(x), TypeError);
  for (const e of [null, [], {}, { ...ok, pad: '__proto__' }, { ...ok, id: '1' }, { ...ok, id: -1 },
    { ...ok, id: 1.3 }, { ...ok, id: 65536 }, { ...ok, id: NaN }, { ...ok, captured: 1 },
    { ...ok, captured: 'false' }, { ...ok, seen: 'SP' }, { ...ok, note: 'override' },
    { ...ok, type: 'constructor' }, { ...ok, type: 'unknown' }, { ...ok, x: 0 }, down(1),
    { ...key('Escape'), seen: 'P' }, { ...key(), repeat: 0, seen: '-' }]) no(make([e]));
  for (const obj of [null, undefined, 2, [], make(''), make([]), make(new Array(7)),
    { steps: [ok] }, { version: 2, steps: [ok] }, { ...make([ok]), title: 'name' },
    make(new Array(257).fill(ok)), JSON.parse('{"version":1,"steps":[],"__proto__":{}}')]) no(obj);
  assert.equal(trace.replay(make(new Array(256).fill(ok))).rows.length, 256);
});

test('the Chrome touch trace isolates the uncaptured move on port, not starboard', () => {
  const file = json(join(root, 'evidence', 'chrome-touch.json'));
  const { rows, first } = trace.replay(file);
  assert.equal(rows.length, 7);
  assert.deepEqual(rows.filter(row => !row.match).map(row => row.number), [5]);
  assert.equal(first.note, 'before-first-move');
  assert.deepEqual(first.step, { type: 'move', id: 2, captured: false, seen: 'PS' });
  assert.equal(first.expected, 'S');
  assert.deepEqual(first.contacts, [{ id: 1, pad: 'starboard', active: true }]);
  assert.equal(rows.at(-1).expected, '-');
  const fixed = structuredClone(file);
  fixed.steps[4].seen = 'S';
  assert.equal(trace.replay(fixed).first, null);
});
