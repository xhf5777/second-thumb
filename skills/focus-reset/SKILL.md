# Stuck controls after switching tabs

A player holds a key and a pad, switches tabs, then returns to a moving vehicle. The missing events may be keyup, pointerup, or both. Resume must begin neutral for a hold-to-act interface.

Capture a snapshot at window blur, document visibilitychange when hidden, pagehide, or an explicit pause. Reset all owners synchronously at each boundary. A later key repeat must not restart a hold. Do not infer fresh input from focus alone. Ignore new downs while a game is suspended and start accepting them only after resume.

Clear the key set and the pointer map together. Reset any derived visuals, buffered movement and timers before the next simulation tick. Pausing physics and clearing input solve different problems.

Test an interrupted chord with no releases, a late keyup, a repeat, and a fresh press. Only the fresh press should start an engine again. Check real app switching separately from dispatching a synthetic blur event.

Run the local example with `node tools/replay.mjs examples/focus-reset.json`. Lookup terms: blur hidden stuck controls.

