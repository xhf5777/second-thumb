# Capture request refused on press

The pad lights up even though it never secured capture. On a strict hold-to-act pad, a failed request must not add an owner. This differs from a captured drag that later lost its target.

Check the result of setPointerCapture in the pointerdown handler. A detached node, an inactive pointer, or a delayed request can foil capture. A non-throwing call alone is insufficient. Check hasPointerCapture on the intended pad before committing the new contact. Record success or failure without retaining coordinates.

Attempt capture while the pointer is active. If it fails, leave unrelated owners alone and expose a neutral state for this contact. Applications deliberately supporting uncaptured gestures need a different policy and terminal listeners.

Test a refused second press while the other pad is held. The first owner must continue. Next inject a late up for the refused pointer and confirm that it changes nothing. See Pointer Events Level 3 §9.

Run the local example with `node tools/replay.mjs examples/capture-refused.json`. Lookup terms: setpointercapture failed request.

