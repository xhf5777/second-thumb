# Keyboard and touch hold one action

Hold A for port and press the same pad with one finger. Lift the finger. Port still has a keyboard owner. Clearing a single shared flag on pointerup loses the held key. A similar failure occurs on keyup while the finger remains.

Compare the physical KeyboardEvent.code with pointer IDs. Keep them in separate namespaces. A repeated keydown never creates a new owner. After a reset, a repeat alone cannot create a fresh hold. Preserve native button activation for assistive technology when designing application controls.

Project state from the union of key owners and pointer owners after each event. Release the corresponding key even if focus or modifiers have changed. Scope keyboard shortcuts to the control surface so form fields can still accept text.

Replay finger-first and key-first orders. Repeat a key, release it once, then send a late up. A remaining finger stays active until released. Check the interruption path independently.

Run the local example with `node tools/replay.mjs examples/held-key.json`. Lookup terms: keyboard touch overlap repeat.

