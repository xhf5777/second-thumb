# Pointer cancellation without a normal release

A finger is pressed, then a gesture, system interruption, or device change suppresses the stream. The final event may be pointercancel. Waiting for a matching pointerup can leave a virtual control latched indefinitely.

Log the first sample immediately after cancel. If no cancel was observed, inspect the event target, document listeners, and page lifecycle. A missing terminal event alone does not identify the cause. A later lostpointercapture can be redundant.

Handle cancel with the same owner-specific cleanup used for up. Do not commit a click, shot, or other irreversible action on cancellation. Choose the touch-action policy before the gesture, scoped to the interactive surface. Leave browser scrolling and zoom available elsewhere.

Inject a cancel for one contact while another remains held. The survivor must continue. Next deliver a duplicate cancel and an up for the old ID. Neither may change the surviving hold. See Pointer Events Level 3 §§4.2.7 and 8.

Run the local example with `node tools/replay.mjs examples/interrupted-stream.json`. Lookup terms: pointercancel interrupted gesture.

