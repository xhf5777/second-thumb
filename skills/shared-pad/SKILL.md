# Two fingers on the same button

Place fingers 1 and 2 on port. Lift finger 1 while finger 2 remains down. Port must stay on. If it goes dark, one Boolean or one stored pointer ID per pad probably discarded the second hold.

Check that both pointerdown events reached the pad before blaming release logic. A handler that accepts only isPrimary can discard the second finger at entry. Count distinct owners, not repeated events. A repeated up or cancel for an absent ID must leave the other hold intact.

Store a pointer-to-pad mapping. Remove only the contact ending now. Derive each button state from the union of active contacts and held keyboard keys. Account for any synthetic click handler that also changes state.

Repeat with the release order reversed. Then cancel one finger and lift the other. Only the final owner leaving should turn the button off.

Run the local example with `node tools/replay.mjs examples/shared-pad.json`. Lookup terms: same button two fingers released.

