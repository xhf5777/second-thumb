# Lost pointer capture during a drag

A drag acquired capture. Its target changed, or lostpointercapture fired for a retired owner. A switch may stay on when the contact leaves, or switch off after the same button has already regained capture.

Record the event's target pad, the pad owning this pointer ID, and whether the original pad still has capture. The browser can carry a new pending target during a handoff. A stale loss from a different pad must not delete the current owner. A loss on the owner with capture false ends this hold. A move reporting false after capture was established has the same outcome under this policy.

Route lostpointercapture by element and pointer ID. Ignore it if the event belongs to a different pad or the owner already holds capture again. Removing a contact more than once must be harmless. A late lost event by itself cannot identify a contact lifetime.

Test an established drag transferred to another element, pointerup followed by loss, and loss after reuse of the same numeric ID by the opposite pad. In each case a second finger remains independent. See Pointer Events Level 3 §§4.1.3.2 and 9.

Run the local example with `node tools/replay.mjs examples/capture-transfer.json`. Lookup terms: drag lostpointercapture transferred.

