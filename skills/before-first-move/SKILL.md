# Pending capture released before first move

A player presses port. The control requests capture and hasPointerCapture is true. An overlay releases it before the next event. A move arrives with capture false. The pad is still lit. Look for a down followed by an uncaptured move with no intervening gotpointercapture on the owner.

In the Pointer Events pending-capture algorithm, a pending target can be cleared before it becomes the current target. There may be no lostpointercapture notification to wait for. Compare the event stream with a drag that starts with a captured move. A missing log entry alone cannot tell you which happened.

With a capture-required pad, drop the specific contact when the app explicitly releases it. As a backstop, observe pointermove on the document in capture phase, query the original element's hasPointerCapture(pointerId), and stop that contact on false. Also handle pointerup and pointercancel there. A stationary pointer need not generate another move. Never depend on a timer to infer release.

Check that a second, held pad stays active. The active-capture comparison should instead show gotpointercapture before a loss. See Pointer Events Level 3 §§4.1.3.2 and 9.

Run the local example with `node tools/replay.mjs examples/before-first-move.json`. Lookup terms: pending capture released before first move.

