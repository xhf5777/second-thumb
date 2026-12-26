# Replaying a two-pad trace

Consider a game where the left thumb holds a steering control and the right thumb provides thrust. Port (**P**) and starboard (**S**) stand for two independent actions. Either can be held by several contacts or a key. There is no last-input-wins rule.

## Reproduce a stuck pad

1. Open the local page and select **Live test**. Switch on **Release port capture on press**.
2. Hold starboard. Move it slightly to establish capture. Keep holding while pressing port with another finger.
3. Slide on port, then release port and finally starboard. Select **Replay this trace**.
4. Inspect the first move on port. If the request was released while still pending, the move has `captured: false`. The faulty example keeps port lit. **Expected** shows only starboard.

The [seven-step recording](evidence/chrome-touch.json) came from Chrome 155.0.8059.84 with emulated touch at 390 × 844 CSS pixels. Touches went through the browser's input dispatcher. The example deliberately released port capture before the first move. At step 5 the recorder reported `PS` and the policy reported `S`. The extra starboard move is absent from the shorter [six-step fixture](examples/before-first-move.json).

With the switch off, the normal adapter keeps capture. To inject the same loss into that adapter, release capture on the port element from a separate test harness after its down and before its first move. The first uncaptured move should retire only port. For a different case, wait for a captured move before releasing. Look for `gotpointercapture` followed by `lostpointercapture`. Event order can vary by browser and input device. The saved run used browser emulation. Physical touch hardware has not been tested.

## Format

Use a UTF-8 JSON file up to 64 KiB, with exactly `version` (number 1) and `steps` (1 to 256 items). Start with both outputs off and the control accepting presses. Each item has `type`, `seen` and the fields in its row below. Extra fields are rejected.

```json
{
  "version": 1,
  "steps": [
    { "type": "down", "id": 1, "pad": "port", "captured": true, "seen": "P" },
    { "type": "down", "id": 2, "pad": "starboard", "captured": true, "seen": "PS" },
    { "type": "up", "id": 1, "seen": "-" }
  ]
}
```

Here the first difference is step 3. Finger 2 is still pressing starboard. Log the observed output of your game **after** processing each event, before any later inputs. Computing `seen` with the reference model would hide the very bug you want to find.

| Event type | Extra fields | Reference action |
| --- | --- | --- |
| `down` | `id`, `pad`, `captured` | Accept a new ID only if capture was requested successfully and the pad reports it. |
| `got` | `id`, `pad` | Record that the original pad received capture. |
| `move` | `id`, `captured` | Retire this contact if the original pad no longer has capture. |
| `lost` | `id`, `pad`, `captured` | Retire the matching owner if capture is still absent. |
| `up`, `cancel` | `id` | Forget only this contact. |
| `keydown` | `code`, `repeat` | Hold a key on a fresh press. Ignore auto-repeat. |
| `keyup` | `code` | Release only this key. |
| `blur`, `hidden`, `pagehide`, `pause` | None | Clear all holds. Suspend input. |
| `resume` | None | Accept new presses. Never restore a prior hold. |

- `seen` is one of `"-"`, `"P"`, `"S"` or `"PS"`. Off is `"-"`. One remaining owner is enough to keep its side active.
- `id` is a local integer from 0 to 65535. Keep it stable for the life of the contact. Use a new number on the next press. Do not filter out secondary pointers.
- `pad` is `"port"` or `"starboard"`. Sample `captured` as a boolean with `originalPad.hasPointerCapture(pointerId)`. For `lost`, name the pad receiving the notification and sample it again.
- `code` is `"KeyA"` (port) or `"KeyD"` (starboard). `repeat` is a boolean. The live page also maps Enter and Space on a focused pad to its action key.

The recorder assigns fresh numbers in press order. It keeps the first move on each contact and later changes to capture. It does not export coordinates, native pointer IDs, file names, times or text typed elsewhere. After a reset it records a resume on focus, visibility restoration or the next fresh press. A full recording stops input until cleared. The final sample is the last event observed before the stop.

## Where to look next

The [reference model](lib/trace.js) assumes controls that **require capture**. A drag-to-switch control or a joystick that follows position needs a different policy. This format cannot measure latency, determine where a finger landed, or detect a lost event without a later observation. If the app releases capture itself, end the hold in that code path. A stationary contact may never send another move.

The first differing row can suggest one of eight [notes](skills/). A trace can also disagree without matching a note. The model leaves that case open. Use the [Pointer Events Level 3 specification](https://www.w3.org/TR/2026/REC-pointerevents3-20260630/) for the pending capture algorithm (§4.1.3.2), cancellation (§4.2.7) and pointer capture (§9). The union of key and finger holds, pause handling and port/starboard mapping are choices made by this demo.
