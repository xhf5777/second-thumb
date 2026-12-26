# Lifting one finger stops the other pad

Hold port with one finger and starboard with another. Release only the second contact. A common bug clears both flags, especially when the release arrives over a different target. Another bug ignores all non-primary touches so the second pad never turns on.

First compare samples immediately after both downs. If both were active, inspect the first up and ensure the event ID identifies the ending contact. The hit-tested element under the finger may differ from the element that began the hold. A document-level terminal event is useful when a pad was removed or capture ended.

Index active contacts by pointer ID and remove the ending ID only. Avoid clearing by event target or last button touched. An up for an unknown pointer must leave all real owners unchanged.

Run both release orders, a release outside the original pad, and a stray up for a third pointer. In each trace verify the remaining engine before checking the final neutral state.

Run the local example with `node tools/replay.mjs examples/split-release.json`. Lookup terms: other pad release independent.

