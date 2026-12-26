import test from 'node:test';
import assert from 'node:assert/strict';
import trace from '../lib/trace.js';

// An oracle built from the event history, independent of the forward map.
// Reverse search for eligible presses, then eliminate those ended since.
// Each path starts neutral and may include stray releases.
function inspect(history) {
  let port = false, starboard = false;
  if (history.at(-1)?.type === 'pause') return '-';
  const begin = history.findLastIndex(e => e.type === 'pause');
  const resumed = begin < 0 ? -1 : history.findIndex((e, i) => i > begin && e.type === 'resume');
  if (begin >= 0 && resumed === -1) return '-';
  for (let i = history.length - 1; i > resumed; i--) {
    const s = history[i];
    let pad;
    if (s.type === 'down' && s.captured) {
      const ended = history.slice(i + 1).some(e => e.id === s.id && (
        e.type === 'up' || e.type === 'cancel' || (e.type === 'move' && !e.captured) ||
        (e.type === 'lost' && e.pad === s.pad && !e.captured)));
      if (ended) continue;
      pad = s.pad;
    } else if (s.type === 'keydown' && !s.repeat) {
      if (history.slice(i + 1).some(e => e.type === 'keyup' && e.code === s.code)) continue;
      pad = s.code === 'KeyA' ? 'port' : 'starboard';
    }
    port ||= pad === 'port';
    starboard ||= pad === 'starboard';
  }
  return (port ? 'P' : '') + (starboard ? 'S' : '') || '-';
}

test('every 1–5 step path over 12 actions agrees with the history oracle', () => {
  const history = [];
  let checked = 0;
  const actions = [
    { type: 'down', id: 1, pad: 'port', captured: true },
    { type: 'down', id: 2, pad: 'port', captured: true },
    { type: 'down', id: 3, pad: 'starboard', captured: true },
    { type: 'up', id: 1 }, { type: 'cancel', id: 2 },
    { type: 'lost', id: 3, pad: 'starboard', captured: false },
    { type: 'move', id: 1, captured: false },
    { type: 'keydown', code: 'KeyA', repeat: false },
    { type: 'keydown', code: 'KeyA', repeat: true },
    { type: 'keyup', code: 'KeyA' },
    { type: 'pause' }, { type: 'resume' },
  ];
  function visit(state) {
    if (history.length === 5) return;
    for (const e of actions) {
      history.push(e);
      const after = trace.advance(state, e);
      const expected = inspect(history);
      if (trace.output(after) !== expected) assert.fail(JSON.stringify(history));
      checked++;
      visit(after);
      history.pop();
    }
  }
  visit(trace.initial());
  assert.equal(checked, 271452);
});
