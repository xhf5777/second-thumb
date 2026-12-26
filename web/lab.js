(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const model = globalThis.ThumbTrace, samples = globalThis.ThumbExamples;
  const menu = $('examples'), events = $('events'), sea = $('sea');
  const meaning = { '-': 'Off', P: 'Port', S: 'Starboard', PS: 'Both' };
  const descriptions = {
    'before-first-move': 'The left pad loses capture before the first move. Which engine should keep running?',
    'capture-transfer': 'A drag starts normally. The left pad loses capture when another element takes over.',
    'shared-pad': 'Two fingers hold port. The first lifts while the second stays down.',
    'split-release': 'One finger holds each side. The right lifts first.',
    'interrupted-stream': 'The browser cancels one contact. Its partner is still down.',
    'focus-reset': 'A background tab loses its key and finger releases. A repeated key arrives after focus returns.',
    'held-key': 'A finger lifts from port while the A key stays down.',
    'capture-refused': 'The second pad cannot capture the new finger. The first contact is still valid.',
  };
  const titles = {
    'before-first-move': 'A stuck left engine',
    'capture-transfer': 'Capture changes hands',
    'shared-pad': 'Two fingers, one pad',
    'split-release': 'Both engines cut out',
    'interrupted-stream': 'A cancelled touch',
    'focus-reset': 'Back from another tab',
    'held-key': 'One key, one finger',
    'capture-refused': 'A failed press',
  };
  const oneOff = 'local';
  for (const k of Object.keys(samples)) menu.add(new Option(titles[k], k));
  let name = menu.value, selectedFile = null, selectedTitle = '';
  let rows = [], first = null, cursor = 0, view = 'seen', live = false;
  let steps = [], stream = null, paused = false, full = false, serial = 0;
  const pointers = new Map(), heldKeys = new Set();
  const pName = pad => pad === 'port' ? 'Port' : 'Starboard';
  const press = (el, state) => el.setAttribute('aria-pressed', String(state));
  const replace = (el, text) => { el.textContent = text; };
  const error = text => { $('error').hidden = !text; replace($('error'), text); };
  const rowText = e => {
    const pad = e.pad ? pName(e.pad) : '';
    const touch = '#' + e.id;
    switch (e.type) {
      case 'down': return pad + ' ' + touch + ' down';
      case 'got': return 'Capture ' + touch;
      case 'move': return 'Move ' + touch;
      case 'lost': return 'Lost ' + touch;
      case 'up': return 'Lift ' + touch;
      case 'cancel': return 'Cancel ' + touch;
      case 'keydown': return e.code.slice(-1) + (e.repeat ? ' repeat' : ' down');
      case 'keyup': return e.code.slice(-1) + ' up';
      case 'blur': return 'Focus lost';
      case 'hidden': return 'Tab hidden';
      case 'pagehide': return 'Page hidden';
      case 'pause': return 'Pause';
      case 'resume': return 'Resume';
    }
  };
  function describe(e) {
    if (e.type === 'down') return pName(e.pad) + ' ' + (e.captured ? 'accepted' : 'refused') + ' capture for #' + e.id + '.';
    if (e.type === 'lost') return pName(e.pad) + ' reported lost capture for #' + e.id + '. Capture on that pad is now ' + (e.captured ? 'on.' : 'off.');
    if (e.type === 'got') return pName(e.pad) + ' got capture for #' + e.id + '.';
    if (e.type === 'move') return 'Contact #' + e.id + ' moved ' + (e.captured ? 'with' : 'without') + ' capture.';
    return rowText(e) + '.';
  }
  function engine(state) {
    sea.dataset.state = state;
    for (const [id, letter] of [['port', 'P'], ['starboard', 'S']]) {
      const on = state.includes(letter);
      const meter = $(id + 'State');
      replace(meter, on ? 'Running' : 'Off');
      meter.classList.toggle('on', on);
      press($(id), on && live);
    }
  }
  function addRow(row, n) {
    const tr = events.insertRow();
    const button = document.createElement('button');
    replace(button, n + 1);
    button.setAttribute('aria-label', 'Step ' + (n + 1) + '. ' + describe(row.step));
    tr.insertCell().append(button);
    for (const text of [rowText(row.step), meaning[row.expected], meaning[row.step.seen]]) replace(tr.insertCell(), text);
    tr.classList.toggle('missed', !row.match);
    tr.onclick = () => {
      if (live) review(n);
      else show(n);
    };
  }
  function show(index) {
    const r = rows[index];
    if (!r) return;
    const active = events.rows[index];
    events.rows[cursor]?.removeAttribute('aria-current');
    cursor = index;
    active.setAttribute('aria-current', 'true');
    const scroll = events.closest('.tape');
    const h = scroll.querySelector('thead').offsetHeight;
    const top = active.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
    if (top < h) scroll.scrollTop += top - h - 1;
    else if (top + active.offsetHeight > scroll.clientHeight) scroll.scrollTop += top + active.offsetHeight - scroll.clientHeight + 2;
    $('scrub').value = index + 1;
    $('scrub').setAttribute('aria-valuetext', 'Step ' + (index + 1) + ' of ' + rows.length);
    replace($('position'), (index + 1) + ' / ' + rows.length);
    $('prev').disabled = !index;
    $('next').disabled = index === rows.length - 1;
    engine(view === 'seen' ? r.step.seen : r.expected);
    const status = $('status'), headline = document.createElement('strong');
    status.classList.toggle('mismatch', !r.match);
    let label = 'Step ' + r.number;
    if (!r.match) label += first?.number === r.number ? ' · First difference' : ' · Difference';
    replace(headline, label + '. ');
    status.replaceChildren(headline, document.createTextNode(describe(r.step) +
      ' Expected ' + meaning[r.expected].toLowerCase() + ', recorded ' + meaning[r.step.seen].toLowerCase() + '.'));
    $('jump').hidden = !first || live;
    if (first) replace($('jump'), 'Go to first difference · ' + first.number);
    if (first?.number === r.number) replace($('jump'), first.note ? 'Read the fix' : 'Check this event');
  }
  function guide() {
    const article = $('guideText');
    article.replaceChildren();
    const set = (heading, text) => {
      replace($('guideTitle'), heading);
      for (const paragraph of text) {
        const p = document.createElement('p');
        replace(p, paragraph);
        article.append(p);
      }
    };
    if (live) {
      set('Try a capture loss', [
        'Turn on “Release port capture on press”. Hold port and slide a little. The sample deliberately keeps the left engine on when a move arrives without capture. Lift your finger, then select “Replay this trace” to compare the two outputs.',
        'Try the same gesture with the switch off. Hold starboard with another finger or with D to check that it survives. In the live test, A and D act while the pad area has focus. The two pads also accept Space and Enter.',
        'Each trace starts with both engines off. Only contact numbers, actions and engine states enter the trace. The recorder keeps changes in capture, including the first move. It skips repeated moves with the same capture state.',
      ]);
    } else if (!first) set('The outputs agree', ['Every recorded output matches the two-pad policy in this trace. Try another example or test a new gesture.']);
    else if (!first.note) set('Check the initial state', ['The output differs, but these eight guides do not narrow it down. Start with no active contacts or keys. Check the event order and the two output bits.']);
    else {
      const note = samples[first.note];
      set(note.title, note.text);
      const a = document.createElement('a');
      a.href = 'skills/' + first.note + '/SKILL.md';
      replace(a, 'Open the source note');
      article.append(a);
    }
  }
  function selectView(next) {
    view = next;
    press($('seen'), next === 'seen');
    press($('expected'), next === 'expected');
    show(cursor);
  }
  function mode(isLive) {
    live = isLive;
    document.body.classList.toggle('live', live);
    press($('live'), live);
    press($('replay'), !live);
    for (const el of [menu, $('rail'), document.querySelector('.switch')]) el.hidden = live;
    $('picker').querySelector('svg').toggleAttribute('hidden', live);
    for (const id of ['pads', 'liveOptions', 'review']) $(id).hidden = !live;
    error('');
  }
  function openTrace(key, index) {
    ++serial;
    clearInputs();
    mode(false);
    name = key;
    menu.value = key;
    const source = key === oneOff ? selectedFile : samples[key].file;
    ({ rows, first } = model.replay(source));
    replace($('headline'), key === oneOff ? selectedTitle : titles[key]);
    replace($('summary'), key === oneOff ? (first ? 'Start at the first difference. Switch between recorded and expected outputs.' : 'The trace starts with both engines off. All ' + rows.length + ' steps match.') : descriptions[key]);
    events.replaceChildren();
    rows.forEach(addRow);
    $('save').disabled = false;
    $('scrub').max = rows.length;
    cursor = index ?? ((first?.number || 1) - 1);
    selectView('seen');
    guide();
  }
  function custom(file, title, index) {
    model.validate(file);
    selectedFile = file;
    selectedTitle = title;
    if (!menu.querySelector('option[value="local"]')) menu.add(new Option(title, oneOff));
    menu.querySelector('option[value="local"]').textContent = title;
    openTrace(oneOff, index);
  }
  function review(index) {
    if (!steps.length || pointers.size || heldKeys.size) return;
    custom({ version: 1, steps: steps.slice() }, 'Your live test', index);
    $('replay').focus({ preventScroll: true });
  }
  menu.onchange = () => openTrace(menu.value);
  $('seen').onclick = () => selectView('seen');
  $('expected').onclick = () => selectView('expected');
  $('prev').onclick = () => show(cursor - 1);
  $('next').onclick = () => show(cursor + 1);
  $('scrub').oninput = e => show(Number(e.target.value) - 1);
  $('jump').onclick = () => {
    if (cursor !== first.number - 1) show(first.number - 1);
    else {
      $('guide').tabIndex = -1;
      $('guide').focus({ preventScroll: true });
      $('guide').scrollIntoView({ block: 'start' });
    }
  };
  $('open').onclick = () => $('pick').click();
  $('pick').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const ticket = ++serial;
    try {
      if (file.size > model.maxBytes) throw new Error('Choose a JSON trace up to 64 KiB.');
      const raw = await file.text();
      if (ticket !== serial) return;
      let obj;
      try { obj = JSON.parse(raw); } catch { throw new Error('Check the JSON syntax and try again.'); }
      custom(obj, 'Your local trace');
    } catch (e) {
      if (ticket === serial) error('Could not open the file. ' + (e instanceof DOMException ? 'Select it again.' : e.message));
    }
  };
  $('save').onclick = () => {
    const data = JSON.stringify({ version: 1, steps: rows.map(r => r.step) }) + '\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = 'second-thumb-' + (live || name === oneOff ? 'trace' : name) + '.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  // The recorder is intentionally independent of the reference model.
  // It never stores coordinates, wall-clock times or the browser's pointer IDs.
  let nextID = 0;
  const consumedClicks = new Set();
  const contacts = () => pointers.size + heldKeys.size;
  function clearInputs() {
    for (const [id, item] of pointers) {
      if (item.el.hasPointerCapture(id)) item.el.releasePointerCapture(id);
    }
    pointers.clear();
    heldKeys.clear();
    aliases.clear();
    consumedClicks.clear();
    $('open').disabled = false;
    $('replay').disabled = false;
  }
  function sample() {
    let left = heldKeys.has('KeyA'), right = heldKeys.has('KeyD');
    for (const item of pointers.values()) {
      if (!item.on) continue;
      if (item.el.id === 'port') left = true;
      else right = true;
    }
    return (left ? 'P' : '') + (right ? 'S' : '') || '-';
  }
  function buttons() {
    $('fault').disabled = Boolean(contacts() || full);
    $('save').disabled = !steps.length;
    $('review').disabled = Boolean(contacts() || !steps.length);
    $('open').disabled = Boolean(contacts());
    $('replay').disabled = Boolean(contacts());
  }
  function record(e) {
    if (!live || full) return;
    const seen = sample();
    steps.push({ ...e, seen });
    stream = model.advance(stream, e);
    const expected = model.output(stream);
    const row = { number: steps.length, step: steps.at(-1), expected, match: seen === expected };
    if (!row.match && !first) first = model.replay({ version: 1, steps }).first;
    rows.push(row);
    addRow(row, rows.length - 1);
    show(rows.length - 1);
    if (first && first.number === row.number && first.note) {
      const label = document.createElement('strong');
      label.textContent = ' Check “' + samples[first.note].title + '” in replay.';
      $('status').append(label);
    }
    if (steps.length === model.limit) {
      full = true;
      clearInputs();
      engine('-');
      replace($('status'), 'Trace full at 256 steps. Inputs stopped. Replay, save or clear this trace.');
    }
    buttons();
  }
  function begin() {
    ++serial;
    clearInputs();
    mode(true);
    nextID = 0;
    steps = [];
    rows = [];
    cursor = 0;
    view = 'seen';
    first = null;
    full = paused = false;
    stream = model.initial();
    replace($('headline'), 'Try both engines');
    replace($('summary'), 'Hold both pads, then lift one finger. For keyboard input, focus a pad and use A and D.');
    events.replaceChildren();
    $('jump').hidden = true;
    $('status').classList.remove('mismatch');
    replace($('status'), 'Ready. Both engines are off.');
    buttons();
    engine('-');
    guide();
  }
  $('live').onclick = () => {
    if (!live) begin();
    $('port').focus({ preventScroll: true });
  };
  $('replay').onclick = () => {
    if (!live) return;
    if (steps.length) review();
    else openTrace(name);
  };
  $('reset').onclick = begin;
  $('review').onclick = () => review();
  function boundary(type) {
    if (!live || full || paused || !contacts()) return;
    paused = true;
    clearInputs();
    record({ type });
  }
  function resume() {
    if (!live || full || !paused || document.hidden) return;
    paused = false;
    record({ type: 'resume' });
  }
  function pressKey(code, repeat) {
    if (!live || full) return;
    if (!repeat) resume();
    if (full) return;
    if (!repeat && !paused) heldKeys.add(code);
    record({ type: 'keydown', code, repeat });
  }
  function liftKey(code) {
    if (heldKeys.delete(code)) record({ type: 'keyup', code });
  }
  function pointerDown(e) {
    if (!live || full || e.button !== 0 || pointers.has(e.pointerId)) return;
    resume();
    if (paused || full) return;
    const el = e.currentTarget;
    el.focus({ preventScroll: true });
    const id = ++nextID;
    let captured = false;
    try {
      el.setPointerCapture(e.pointerId);
      captured = el.hasPointerCapture(e.pointerId);
    } catch { /* The active pointer may have ended. Record refusal below. */ }
    if (captured) pointers.set(e.pointerId, { id, el, on: true, moved: null });
    record({ type: 'down', id, pad: el.id, captured });
    if (captured && $('fault').checked && el.id === 'port' && el.hasPointerCapture(e.pointerId)) {
      // Deliberately faulty adapter for a reproducible trace. Keep the sample on
      // until up/cancel/lost, even if the very first move has no capture.
      el.releasePointerCapture(e.pointerId);
    }
  }
  for (const el of [$('port'), $('starboard')]) {
    el.addEventListener('pointerdown', pointerDown);
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('click', e => {
      // Native switch activation may send only a click. Simulate a single key tap.
      if (!live || full || e.detail || e.pointerType || consumedClicks.has(el)) return;
      const code = el.id === 'port' ? 'KeyA' : 'KeyD';
      if (heldKeys.has(code)) return;
      pressKey(code, false);
      liftKey(code);
    });
  }
  for (const [dom, type] of Object.entries({
    gotpointercapture: 'got', lostpointercapture: 'lost', pointermove: 'move',
    pointerup: 'up', pointercancel: 'cancel',
  })) {
    document.addEventListener(dom, e => {
      const p = pointers.get(e.pointerId);
      if (!live || !p) return;
      const { id, el } = p;
      const captured = el.hasPointerCapture(e.pointerId);
      if (type === 'move') {
        if (captured === p.moved) return;
        p.moved = captured;
        if (!captured && !($('fault').checked && el.id === 'port')) p.on = false;
        record({ type, id, captured });
      } else if (type === 'got' || type === 'lost') {
        if (e.target !== el) return;
        if (type === 'lost' && !captured) p.on = false;
        record(type === 'lost' ? { type, id, pad: el.id, captured } : { type, id, pad: el.id });
      } else {
        pointers.delete(e.pointerId);
        record({ type, id });
      }
    }, true);
  }
  const aliases = new Map();
  document.addEventListener('keydown', e => {
    if (!live || full || e.isComposing || e.metaKey || e.altKey || e.ctrlKey || !e.target.closest?.('#pads')) return;
    let code = e.code;
    if (e.code === 'Space' || e.code === 'Enter') {
      code = e.target.id === 'port' ? 'KeyA' : 'KeyD';
      consumedClicks.add(e.target);
    } else if (code !== 'KeyA' && code !== 'KeyD') return;
    e.preventDefault();
    if (aliases.has(e.code)) {
      if (e.repeat && (!e.code.startsWith('Key') || steps.at(-1)?.repeat)) return;
      code = aliases.get(e.code);
    }
    const held = heldKeys.has(code);
    if (!e.repeat) aliases.set(e.code, code);
    if (!held || e.repeat) pressKey(code, e.repeat);
  });
  document.addEventListener('keyup', e => {
    const code = aliases.get(e.code);
    if (!code) return;
    aliases.delete(e.code);
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      const el = $(code === 'KeyA' ? 'port' : 'starboard');
      setTimeout(() => consumedClicks.delete(el), 0);
    }
    if (![...aliases.values()].includes(code)) liftKey(code);
  }, true);
  $('pads').addEventListener('focusout', e => {
    if (!$('pads').contains(e.relatedTarget) && heldKeys.size) boundary('blur');
  });
  window.addEventListener('blur', () => boundary('blur'));
  window.addEventListener('pagehide', () => boundary('pagehide'));
  document.addEventListener('visibilitychange', () => document.hidden ? boundary('hidden') : resume());
  window.addEventListener('focus', resume);
  window.addEventListener('pageshow', resume);
  openTrace(name);
})();
