# Design

## Context

See proposal.md for why, and `specs/` for the behaviour. What exists today:

- **Sim.**
  - `src/sim` is headless and fixed-tick (`TICK_HZ = 20`). State is plain JSON: the map is plain arrays and `serialize` is `JSON.stringify`.
  - Every command carries `playerId`. `applyCommand` rejects unknown players. Most multi-player checks already loop over every player: movement, blueprint overlap, trees, `travelToSquare` and duty.
  - There are no roles: any player can run any command.
- **Session** (`src/game/session.ts`).
  - Owns the sim and a runner. `SimDriver` ticks it from R3F's `useFrame`.
  - `send()` fills in `playerId`.
  - `pumpEvents()` compares against the hardcoded `LOCAL_PLAYER` (`'p1'`) instead of `session.playerId`.
  - `setUi({paused})` pauses the runner.
- **Size.** A developed medium town serialises to about 260 KB (map about 71 KB, entities about 186 KB, mostly trees). Each tick, only players, townsfolk, visitors, growth counters, build progress, `tick` and `rng` change.
- **Personal state.**
  - Tips are on the device (localStorage) and `tipEvents` doesn't filter by player.
  - Tracking is in `session.ui`.
  - `edgeArrowStore` is one global list that `setArrows` replaces.
- **Rendering.**
  - `Players` in `Character.tsx` reads the player list once, without subscribing.
  - `AnimatedCharacter` interpolates with `session.alpha` and the change in `s.tick`.
- **Saves.** Format 4 in IndexedDB. `wireAutosave` already skips when there is no `townId`. `validateSave` requires at least one player.
- **No networking dependency yet.**

## Goals / Non-Goals

**Goals:**
- Keep `src/sim` unaware of networking. The network sits entirely in `src/game` and `src/net`, on the existing "commands in, state out" seam.
- Guests run the same UI and renderers as the host, against a session object with the same shape.
- Test host and guest together in Vitest with no browser and no PeerJS.
- Host cost: at most 2 ms of main-thread time per update on a developed medium town. Bandwidth: at most about 40 KB/s per guest in normal play.

**Non-Goals:**
- Lockstep, rollback or prediction beyond the guest's own walking.
- Host migration, reconnecting to a host that has gone, and guests seeing each other's personal UI.
- A TURN relay or a self-hosted broker. The broker can be swapped later behind the transport interface (Decision 3).
- Moving the sim into a Web Worker.

## Decisions

### 1. Star topology with an authoritative host
- The host's browser runs the only simulation. Each guest has one WebRTC data channel to the host. Guests never connect to each other.
- **Alternative: deterministic lockstep**, where every peer runs the sim from the shared command log.
  - Rejected. `Math.sin`, `Math.cos` and similar functions aren't guaranteed identical across browsers, so peers would drift apart. Debugging a drift would be very hard.
  - A joining guest needs a full snapshot anyway.
  - The single-player design already chose an authoritative host.

### 2. Snapshot on join, then keyed patches at 10 Hz
- **Snapshot.** On join, the host sends `serialize(state)`, compressed with the browser's built-in `CompressionStream('gzip')` (about 260 KB down to roughly 30–40 KB) and sent in 16 KB binary chunks. Browsers limit one data-channel message to about 256 KB, so chunking is needed.
- **Patches.** Every 2 ticks the host builds a patch: `{ tick, changed state, events }` (the RNG state is never sent; guests don't need it). `src/net/diff.ts` diffs against a cache of the JSON last sent:
  - entities and players by id, compared by their `JSON.stringify` text;
  - each other top-level key by its text, except the map arrays;
  - the three map arrays and `land.owned` element by element, sent as changed indices.
- **Sending.** Patches go to every guest with `set` and `del` lists. Players', residents' and visitors' fractional numbers are rounded to 3 decimals to save bandwidth. Static entities skip the rounding, because the rounding pass made stringifying slow (see notes.md). The guest copy is only shown, never simulated, so rounding is harmless.
- **Alternative: send the whole state each time.** Rejected: about 2.6 MB/s per guest.
- **Alternative: track changes inside the sim with dirty flags.** Rejected for now because it touches every system in `src/sim`.
  - The diff cost is measured in task 9.2.
  - If it exceeds the budget, the first fallback is to send trees only when their growth stage changes. Tree growth counters are most of the churn.

### 3. A `Transport` interface with PeerJS and loopback implementations
- `Transport` has `send(msg)`, `onMessage`, `onClose` and `close()`. `src/net/peerTransport.ts` wraps a PeerJS `DataConnection` (reliable, ordered). `src/net/loopback.ts` connects two in-memory ends with an optional delay, for tests.
- **Room code to peer id.** The host registers the PeerJS id `cozy-town-v1-<CODE>`, using the default public cloud broker and its default STUN servers. If the broker reports the id as taken, it picks a new code.
- **Codes.** 6 letters from the 24 capitals without I and O: about 191 million codes, generated with `crypto.getRandomValues`. Guests use an id the broker assigns.
- **Privacy.** The broker sees only peer ids and connection setup. Names and town data go only over the direct channel. As with any WebRTC game, players can see each other's IP addresses. A Co-op tip says to share codes only with friends.
- **Alternative: a WebSocket relay server.** Rejected because the user chose the PeerJS cloud. The interface keeps that option open.

### 4. Wire protocol (`src/net/protocol.ts`)
- **Format.** JSON text messages, plus binary snapshot chunks. Each message carries `v: 1`.
- **Guest to host:**
  - `hello{ build, key, name, character }`
  - `cmd{ seq, cmd }`
  - `ping`
  - `bye`
- **Host to guest:**
  - `welcome{ playerId, chunks }`, followed by the snapshot chunks
  - `patch{ tick, set, del, idx, events, ack }`
  - `roster{ players: [{ id, name, colour }] }`
  - `reject{ reason: 'full' | 'version' | 'removed' }`
  - `kicked`
  - `closed`
  - `pong`
- **Checks.** Hand-written guards (no schema library) validate every guest message:
  - anything over 64 KB or of an unknown kind is dropped;
  - each guest's commands go through a token bucket of 60 per second.
- **Command filtering.** The host only accepts command types on an allowlist, which leaves out `playerJoin`, `playerLeave` and `setTownSetting`. It overwrites `playerId` with that guest's id before calling `sim.submit`.
- **Version check.** `build` is `__BUILD_ID__`: the package version plus the git short SHA, injected by Vite `define`. A mismatch is rejected with `'version'`.
- **Liveness.** Ping every 2 s in both directions. After 10 s with no message, the other side counts as gone. On `pagehide`, the host sends `closed` and a guest sends `bye`, so goodbyes are usually instant.

### 5. Sim changes stay small
- **Player.** `Player` gains `name: string`, `away: boolean` and `key: string | null` (the guest device's random id, or null for the host). `GameState` gains `host: PlayerId`.
- **`playerJoin{ playerId: host, guestId, name, character, key }`.** Only the host can issue it.
  - If an away player has the same `key`, it marks them present and refreshes their name and character.
  - Otherwise it creates a player on a free tile by the Town Square, using the `travelToSquare` free-tile search.
  - Called with the host's own id, it only renames the host. Invite friends uses this.
- **`playerLeave{ guestId }`** marks a player away and clears their move input.
- **Guest ids.** Guest player ids are `g1`, `g2` and so on, from a counter in state. They stay deterministic in replays.
- **Away players.**
  - `applyCommand` rejects commands from them.
  - Movement, overlap, duty-nearness and tree-overlap loops skip them. A helper `presentPlayers(s)` is used everywhere these loops exist.
- **Town settings.** `setTownSetting` rejects any player other than `s.host` with "Only the host can change town settings".
- **Determinism.** Join and leave are ordinary commands, so the replay tests still hold. A new replay test uses two players.

### 6. Session modes
- **Solo and host** use `createSession(initial, { mode: 'solo' | 'host' })`.
  - Host mode is solo plus a `NetHost` (`src/net/host.ts`) attached to the session. The NetHost:
    - accepts transports and runs the handshake;
    - issues join and leave commands;
    - relays guest commands;
    - after each tick, every second tick, builds a patch through the existing `sim.subscribe`;
    - sorts each tick's events by player: an event with a `playerId` goes only to that player, others go to everyone.
  - It also keeps the roster and colours. Those aren't sim state, since they only matter while the room is open.
- **Guest** uses `createGuestSession(conn)` in `src/net/guest.ts`. It returns an object with the same shape as `Session`:
  - `state()` returns a local copy built from the snapshot and patches;
  - `sim.subscribe` fires after each patch;
  - `send()` sends `cmd`;
  - `onEvents` and `pumpEvents` replay the events from patches;
  - `runner` is replaced by a mirror clock whose `alpha` is the time since the last patch divided by the patch interval, capped at 1.
  - With these, `useSimSelector`, panels and renderers work unchanged.
- **One `Session` type.** A `mode` field and a `net` handle tell the UI which menu items to show.
- **`pumpEvents` and tips.** `pumpEvents` compares against `session.playerId`. `tipEvents` uses the same per-player filter as audio's `cuesFor`.
- **Pause.** `setUi({ paused })` pauses the runner only in solo mode, or in host mode with no guests. When a guest joins a paused host, the town unpauses.
- **Host in a background tab.** Browsers stop animation frames in hidden tabs, which would freeze every guest's game. While hosting, a tiny Web Worker timer (50 ms) drives `runner.advance` and `pumpEvents` whenever `document.hidden` is true. Worker timers aren't throttled the way page timers are. Found during implementation.
- **Robust commands.** The sim catches a command handler that throws and turns it into a rejection, so one malformed guest command can't stop the host's town. The protocol checks make this a last line of defence.
- **Notebook.** On a guest, N toggles `ui.notebookOpen` only, with no `setNotebookHidden` command.

### 7. Guest's own walking is predicted
- The guest runs the pure movement step from `features/movement.ts` for its own player, at 20 Hz on a local clock, using its current input and its local copy of the map. Patches then don't overwrite the predicted position. Each frame the guest blends toward the host's position, by 15% of the gap plus the expected latency drift. A gap over 2 tiles snaps.
- `interact` and other targeted commands use the host's position for reach. The host checks reach with an extra 0.25 tiles for guests only, so that prediction drift doesn't turn into "too far" rejections.
- **Alternative: a full input-sequence replay** (ack plus re-simulation). Kept for later. The `ack` field is in the protocol so it can be added without a version change.

### 8. Rendering and presence
- `Players` subscribes with `useSimSelector` to the ids of present players.
- `AnimatedCharacter` is unchanged, because the mirror clock provides `alpha` and the change in tick. Other players are interpolated between the last two patches.
- **Name tags** are drei `<Html>` with a `.name-tag[data-colour]` kit style (`world-passive`, `--text-sm`, a tinted surface from the palette).
- **Edge arrows.**
  - `edgeArrowStore` becomes keyed by source: `setArrows(source, list)`, with `getArrows()` merging the sources.
  - An arrow view gains an optional `colour` and `label`.
  - A `PlayerArrows` projector feeds the other present players.
- **Colours** come from the UI role faces: reward (sun) for the host, then info, danger and go, in join order. The roster carries them. They aren't saved.

### 9. Screens
- `App`'s `Screen` gains:
  - `{ id: 'join', error? }`: the join form, with the code, name and character chooser reused from SetupScreen;
  - `{ id: 'guest', session }`.
- Guest GameView skips `wireAutosave` (it has no `townId`), export, and the This town tab.
- Name and character are remembered in `cozy-town:prefs`, together with a guest `key` (a `crypto.randomUUID()`).
- The Invite panel and room chip use Panel, Chip and the role buttons from `src/ui/kit`, following the ui-style rules.

## Risks / Trade-offs

- **[Strict NATs or networks without TURN fail to connect]** → After 15 s the guest sees a clear "Couldn't connect … try another network" message. A TURN server is a documented later option behind `Transport`.
- **[The PeerJS public broker is down or rate-limited]** → Only new connections are affected; open rooms keep working. The host sees "Couldn't open a room right now. Try again in a minute."
- **[The diff costs more than 2 ms on big towns]** → Task 9.2 measures on the large-map fixture. The fallback is to skip trees whose growth stage hasn't changed. A later step would be dirty flags in the sim.
- **[Prediction drift leads to rejected interactions or visible correction]** → The guest reach tolerance and a gentle blend. The playtest checks walking at 150 ms of added latency, using the loopback delay and a throttled browser.
- **[A guest sends hostile messages]** → Allowlist, size cap, rate limit, forced `playerId`, and no `setTownSetting` from guests. Guests can still spend shared coins: co-op is with friends who have the code, and the host can remove a guest.
- **[Hosting doubles the work of the host's main thread]** → The patch build runs at 10 Hz, not per frame. Snapshot compression is async.
- **[Away players pile up in the save]** → Each is about 1 KB. No limit is needed now.

## Migration Plan

- Save format 5. `migrateV4`:
  - adds `host: 'p1'`;
  - gives each player `name: 'Mayor'`, `away: false` and `key: null`;
  - adds the guest id counter.
- A safety copy `:v4` is kept, as for earlier versions. The new fixture `src/sim/fixtures/visitors.v4.json` exercises the upgrade.
- The protocol version starts at 1. A host and guest on different builds are refused by the `build` check, so no compatibility code is needed.
- **Rollback:** reverting the change leaves version 5 saves unreadable by older builds. They fail with the existing "newer version" message and aren't damaged. The `:v4` copy remains.
