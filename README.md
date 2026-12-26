# Second Thumb

One finger lifts and **both engines stop**. Which event broke the controls? Second Thumb replays two-button input, finds the first output that disagrees with a small reference model, and looks up a specific troubleshooting note in a pinned Knolo pack.

![The left engine runs after a contact loses capture. Only the right engine should be running.](evidence/replay.png)

### Try it offline

Open [index.html](index.html) from a local copy. Switch between **Recorded** and **Expected** at step 4. The left wake should disappear. Step back once to see when both engines were supposed to run.

In **Live test**, hold both pads and lift one finger. Try A and D with a pad focused, or switch on **Release port capture on press** and slide a finger on port. This deliberately faulty example helps reproduce a missed release. Let go and select **Replay this trace**. You can save the short recording as JSON. See the [trace format and browser experiment](TRACE.md).

The page works without a server, account or package install. It reads a bundled copy of the eight notes. The CLI below retrieves the note from the actual V5 image over a local MCP connection.

### Replay and check the lookup

Use Node.js 22.14 or later. Run these in the repository root. The first command downloads the locked dependencies.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node tools/replay.mjs evidence/chrome-touch.json --explain
npm run verify
npm test
npm run smoke
npm run build:pack
```

The [Chrome touch recording](evidence/chrome-touch.json) has one extra move compared with the opening example. At **step 5**, contact 2 moves without capture. Only starboard should remain active. The recording shows both engines on. The CLI retrieves [Pending capture released before first move](skills/before-first-move/SKILL.md), exports a redacted receipt, then verifies and cites it in a fresh directory. Without `--explain` the replay needs only Node.

- `verify` checks the shipped receipt against the image and compares both CLI outputs with the files below.
- `test` checks the examples, browser copy, input validation and 271,452 short action sequences against an independent history-based model.
- `smoke` mounts the image with `@knolo/mcp`, checks all eight notes with two searches each, compares the retrieved text, checks a miss and exercises a fresh receipt. It also checks that verification and citation fail on a changed image or policy.
- `build:pack` rebuilds only the eight [source notes](skills/) with `@knolo/box` in isolation and compares the image bytes, source hashes, state root and policy. The published receipt stays intact.

### Portable receipt

[Image](pack/skills.v5) · [Pin and source hashes](pack/pin.json) · [Redacted receipt](pack/pending.receipt.json) · [Verify output](pack/verify.txt) · [Cite output](pack/cite.txt)

```text
xhf5777/second-thumb@1.0.0
sha256     0db74aa387bd258e3a5833080c9893dce9a3accc0cb0604998f083daa512e088
stateRoot  sha256-9b945c8552cd950dd77795db00a54c51fcc657999866124dde56bf8a85268e87
```

To check the two portable files directly with Knolo CLI 6.2.11 on a POSIX shell, run

```sh
./node_modules/.bin/knolo receipt verify pack/pending.receipt.json --pack pack/skills.v5
./node_modules/.bin/knolo receipt cite pack/pending.receipt.json --pack pack/skills.v5
```

The receipt checks retrieval integrity. It cannot establish the cause of a bug or whether a change fixes it. A new lookup produces its own receipt and timestamps. For use in another host, see Knolo’s [mount guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [portable receipt example](https://github.com/HiveForensics-AI/knolo-core/tree/main/examples/receipt-bundle).

### License and authorship

[Apache-2.0](LICENSE). An AI coding agent produced and tested this original project for the Knolo open-source challenge, including the troubleshooting notes and demo. The water illustration was generated for this project. Third-party packages are installed separately under their respective licenses.
