# Tasks

Slices marked [UI] go to the `implementer` agent. Everything else stays in the main session.

## 1. Sim: players who join and leave

- [x] 1.1 Add `name`, `away` and `key` to `Player`, and `host` and a guest id counter to `GameState`. Add `presentPlayers(s)` and use it in the movement, overlap, tree, duty and `travelToSquare` loops. Verify with a test: an away player doesn't block a blueprint.
- [x] 1.2 Add the host-only `playerJoin` and `playerLeave` commands: a new guest by the Town Square, a rejoin by `key`, and a host rename. `applyCommand` rejects commands from away players. Verify with tests covering join at noon, rejoin with 12 logs, a non-host issuing join, and an away player's command.
- [x] 1.3 Make `setTownSetting` reject non-host players. Verify with the "Guest command rejected" scenario test.
- [x] 1.4 Add a two-player replay test (two players chop in the same tick, then join and leave in the command log). Verify with the byte-identical replay test and the "Two players act in one tick" scenario.
- [x] 1.5 Save format 5: add `migrateV4` with a `:v4` safety copy, the `visitors.v4.json` fixture, and `validateSave` accepting away players. Verify with migration tests: v4 to v5 with one player named Mayor, v1 to v5 in one load, and a round trip with an away guest.

## 2. Session: personal by player, pause rule

- [ ] 2.1 Replace the `LOCAL_PLAYER` comparisons in `pumpEvents`, and elsewhere in `src/game` and `src/ui`, with `session.playerId`. Add `mode` and `net` to `Session`. Verify with a session test where `p2` rejections and notices don't reach a `p1` session, and with a grep showing no `LOCAL_PLAYER` left outside sim and newgame code.
- [ ] 2.2 Filter `tipEvents` by player, as `cuesFor` does, and add the three Co-op tips. Verify with tips tests for "Friend picks up logs", "Town moment" and "First guest".
- [ ] 2.3 Pause rule: the runner pauses only in solo mode or in host mode with no guests, and a guest joining unpauses it. In guest mode, N doesn't send `setNotebookHidden`. Verify with session tests for both pause cases and the guest Notebook.

## 3. Net protocol (pure, Node-tested)

- [ ] 3.1 `src/net/roomCode.ts`: generate codes (24 letters, `crypto.getRandomValues`), normalise them (case and spaces) and map them to a peer id. Verify with tests for the alphabet, the length and `"ktr bwe"` normalising to `KTRBWE`.
- [ ] 3.2 `src/net/protocol.ts`: message types, guards, the 64 KB cap, the guest command allowlist, and the token-bucket rate limiter. Verify with tests: garbage, oversized and unknown kinds are dropped; `setTownSetting` and `playerJoin` from a guest are refused; the 61st command in a second is dropped.
- [ ] 3.3 `src/net/diff.ts`: the keyed patch builder and applier (entities and players by id, top-level keys, map arrays by index, positions rounded to 0.01). Verify with a property test: after random sim runs, applying the patches to a snapshot gives the host state, up to rounding.
- [ ] 3.4 Snapshot encoding: gzip through `CompressionStream`, 16 KB chunks, and reassembly. Verify with a round-trip test on the starter fixture and a chunk-count check.

## 4. Transport

- [ ] 4.1 Define the `Transport` interface and `src/net/loopback.ts` (an in-memory pair with optional delay and drop). Verify with tests for message order and close.
- [ ] 4.2 Add `peerjs` (pinned) and `src/net/peerTransport.ts`, which hosts at `cozy-town-v1-<CODE>`, retries on "id taken", joins with a 15 s timeout, and maps broker errors to the spec messages. Verify that typecheck and build pass and that the bundle loads PeerJS only on a code path for Invite or Join (a dynamic import). Check the bundle report.
- [ ] 4.3 Add the 2 s ping, 10 s liveness timeout and `pagehide` goodbyes. Verify with loopback tests using fake timers: a silent peer is dropped after 10 s.

## 5. Host relay

- [ ] 5.1 `src/net/host.ts`: the handshake (`hello` → full/version/removed checks → `playerJoin` → `welcome` and snapshot), the roster and colours, the command relay with a forced `playerId`, and reach tolerance for guests. Verify with loopback tests for "Join by code", "Town is full", the version mismatch, and "Guest cannot act as someone else".
- [ ] 5.2 Build patches every 2 ticks with per-player event routing. Add remove guest (`kicked` plus a removed key for this room) and Stop inviting (`closed`). Verify with loopback tests for "Rejection shown to the guest", "Remove a guest" and "Stop inviting".

## 6. Guest session

- [ ] 6.1 `src/net/guest.ts`: `createGuestSession` (snapshot then patches into a local copy, the mirror clock, event replay, and `send` to `cmd`), with the same shape as `Session`. Verify with a loopback test: a host chops a tree, and the guest's copy shows it felled with a `treeFelled` event in the next patch.
- [ ] 6.2 Predict the guest's own walking (local movement step, blend toward the host's position, snap over 2 tiles). Verify with a loopback test at 150 ms delay: after W is held for 1 s, the guest's shown position stays within 0.3 tiles of the host's final position with no snap.
- [ ] 6.3 Drop-out paths: the guest leaves, the guest goes silent, and the host closes. Verify with loopback tests for "Rejoin keeps the backpack", "Lost connection" and "Host closes the tab" (the guest gets the closed reason).

## 7. Rendering and presence [UI]

- [ ] 7.1 Make `Players` subscribe to the ids of present players, so joiners appear and away players vanish. Verify with two tabs, a join and a leave, in the playtest in 9.1.
- [ ] 7.2 Name tags over other players, in roster colours, shown only with more than one player, using kit tokens. Verify in the `?ui` showcase (a name-tag sample) and in the playtest.
- [ ] 7.3 Make `edgeArrowStore` keyed by source, with `colour` and `label` on arrows, and add a `PlayerArrows` projector. Verify with a unit test that two sources merge, and in the playtest ("Friend off-screen").

## 8. Screens and menus [UI]

- [ ] 8.1 Join screen (code, name, character, remembered in prefs) and the `join` and `guest` screens in `App`, showing every failure message from the spec. Verify each message in the browser, using a stubbed transport for full and version.
- [ ] 8.2 Invite panel (host name, code, Copy showing "Copied", the guest count, Stop inviting) and the top-bar room chip. Verify in the browser and in the `?ui` showcase.
- [ ] 8.3 Pause menu variants (solo, host with guests and its player list with Remove, guest with Leave town), the guest Settings page showing only This device, and Joined and Left notices. Verify in the browser for each variant.
- [ ] 8.4 Add a co-op section to the README (how to host and join, the PeerJS broker, no TURN, and that the host owns the save). Verify that the README renders and its steps match the UI.

## 9. Integration

- [ ] 9.1 Two-browser playtest through the real PeerJS cloud, with two isolated browser contexts on the dev server. Cover: host invites, guest joins, both chop, build and claim a goal, name tags and arrows, the guest's Escape doesn't pause, the host removes and then the guest rejoins with a new code and keeps their backpack, the host quits and the guest gets the message. Record the results in the change notes.
- [ ] 9.2 Measure the host's patch build time and bandwidth per guest on the starter fixture and on a large-map town. Verify the targets of 2 ms or less and 40 KB/s or less, or apply the tree fallback from design Decision 2 and measure again.
- [ ] 9.3 Run the full checks: `openspec validate online-coop --strict`, typecheck, lint, all tests and the build. Verify that all pass.

## Workflow follow-up

- Run /code-review, fix what it finds, then commit.
- Archive the change with specs synced, and merge `feat/online-coop` into `main`. Don't push.
