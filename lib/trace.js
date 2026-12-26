// A two-output reference model. Shared by the offline page and the CLI.
// A bit stays lit as long as any accepted owner remains on that side.
(function (publish) {
  const api = publish();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.ThumbTrace = api;
})(function () {
  'use strict';

  const modes = ['-', 'P', 'S', 'PS'];
  const bit = { port: 1, starboard: 2 };
  const keyBit = { KeyA: 1, KeyD: 2 };
  const fields = new Map(Object.entries({
    down: 'id pad captured', got: 'id pad', move: 'id captured', lost: 'id pad captured',
    up: 'id', cancel: 'id', keydown: 'code repeat', keyup: 'code',
    blur: '', hidden: '', pagehide: '', pause: '', resume: '',
  }).map(([k, v]) => [k, v ? v.split(' ') : []]));
  const limit = 256, maxBytes = 65536;
  const resets = new Set(['blur', 'hidden', 'pagehide', 'pause']);
  const check = (condition, message) => {
    if (!condition) throw new TypeError(message);
  };

  function shape(obj, keys, label) {
    check(obj && typeof obj === 'object' && !Array.isArray(obj) &&
      Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k)),
    label + ' needs exactly ' + keys.join(', ') + '.');
  }

  function validateStep(s, number, observed) {
    const label = 'Step ' + number;
    check(fields.has(s?.type), label + ' has an unknown event.');
    const required = fields.get(s.type);
    shape(s, ['type', ...required, ...(observed ? ['seen'] : [])], label);
    if (observed) check(modes.includes(s.seen), label + ' needs seen = -, P, S or PS.');
    for (const key of required) {
      if (key === 'id') {
        check(Number.isSafeInteger(s.id) && s.id >= 0 && s.id <= 65535, label + ' needs a contact ID from 0 to 65535.');
      } else if (key === 'pad') {
        check(s.pad === 'port' || s.pad === 'starboard', label + ' needs port or starboard.');
      } else if (key === 'code') {
        check(s.code === 'KeyA' || s.code === 'KeyD', label + ' needs KeyA or KeyD.');
      } else check(typeof s[key] === 'boolean', label + ' needs a boolean for ' + key + '.');
    }
  }

  function validate(file) {
    shape(file, ['version', 'steps'], 'The trace');
    check(file.version === 1, 'Use trace version 1.');
    check(Array.isArray(file.steps) && file.steps.length && file.steps.length <= limit,
      'Choose a trace with 1 to ' + limit + ' steps.');
    for (let i = 0; i < file.steps.length; i++) validateStep(file.steps[i], i + 1, true);
    return file;
  }

  function initial() {
    return { fingers: new Map(), keys: new Set(), paused: false };
  }

  function output(state) {
    let mask = 0;
    for (const { pad } of state.fingers.values()) mask |= bit[pad];
    for (const code of state.keys) mask |= keyBit[code];
    return modes[mask];
  }

  function advance(state, e) {
    const fingers = new Map(state.fingers), keys = new Set(state.keys);
    let paused = state.paused;
    const old = fingers.get(e.id);
    if (resets.has(e.type)) {
      fingers.clear();
      keys.clear();
      paused = true;
    } else if (e.type === 'resume') paused = false;
    else if (!paused) {
      switch (e.type) {
        case 'down':
          if (e.captured && !old) fingers.set(e.id, { pad: e.pad, active: false });
          break;
        case 'got':
          if (old?.pad === e.pad) fingers.set(e.id, { ...old, active: true });
          break;
        case 'move':
          if (old && !e.captured) fingers.delete(e.id);
          break;
        case 'lost':
          if (old?.pad === e.pad && !e.captured) fingers.delete(e.id);
          break;
        case 'up': case 'cancel': fingers.delete(e.id); break;
        case 'keydown': if (!e.repeat) keys.add(e.code); break;
        case 'keyup': keys.delete(e.code); break;
      }
    }
    return { fingers, keys, paused };
  }

  // Route a symptom only if the changed output is consistent with it.
  // The result is a reading suggestion, never a claim about hidden browser state.
  function route(previous, state, e) {
    const desired = modes.indexOf(output(state)), actual = modes.indexOf(e.seen);
    const diff = desired ^ actual;
    if (!diff) return null;
    const old = previous.fingers.get(e.id);
    const pad = old?.pad || e.pad;
    const affected = bit[pad];
    if (resets.has(e.type) || previous.paused) return 'focus-reset';
    if (e.type === 'cancel' && old) return 'interrupted-stream';
    if (e.type === 'down' && !old && !e.captured && (diff & affected)) return 'capture-refused';
    if (e.type === 'lost' && old && (diff & affected)) return 'capture-transfer';
    if (e.type === 'move' && old && !e.captured && (diff & affected)) {
      return old.active ? 'capture-transfer' : 'before-first-move';
    }
    if (e.type === 'keydown' || e.type === 'keyup') {
      if (diff & keyBit[e.code]) return 'held-key';
    }
    if (e.type === 'up' || e.type === 'down') {
      const remaining = [...state.fingers.values()];
      if (e.type === 'up' && old && (diff & affected)) {
        if ([...state.keys].some(k => keyBit[k] === affected)) return 'held-key';
        if (remaining.some(v => v.pad === pad)) return 'shared-pad';
      }
      if (e.type === 'up' && remaining.some(v => (diff & bit[v.pad]) && v.pad !== pad)) return 'split-release';
      if (e.type === 'down' && !old && e.captured && previous.fingers.size &&
          remaining.some(v => v.pad !== pad)) return 'split-release';
    }
    return null;
  }

  function replay(file) {
    validate(file);
    let state = initial();
    const rows = file.steps.map((step, i) => {
      const previous = state;
      state = advance(state, step);
      const expected = output(state);
      const match = expected === step.seen;
      return {
        number: i + 1, step, expected, match,
        note: match ? null : route(previous, state, step),
        contacts: [...state.fingers].map(([id, v]) => ({ id, pad: v.pad, active: v.active })),
        keys: [...state.keys], paused: state.paused,
      };
    });
    return { rows, first: rows.find(row => !row.match) ?? null };
  }

  return { limit, maxBytes, initial, advance, output, validate, replay };
});
