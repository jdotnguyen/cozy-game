# Proposal

## Why

The town is built to run itself, which makes it a good place to hang out with friends, but only one person can be in it. Every change so far has kept the seam co-op needs: a headless sim driven by commands that each carry a player id, and state that the UI only reads. This change uses that seam so up to 3 friends can join a host's town over the internet and build it together.

## What Changes

- **Open a town to friends.**
  - From the pause menu, the host chooses **Invite friends**. The game shows a short room code (6 letters, no look-alike characters) with a Copy button.
  - The town stays offline until then. Nothing contacts the internet unless the player hosts or joins.
  - Choosing **Stop inviting** disconnects everyone and closes the room.
- **Join a friend's town.**
  - The title screen gains **Join a friend**. The guest enters the code, a name and a character, then walks into the host's town at the Town Square.
  - Up to 3 guests can join. A 4th sees "This town is full."
  - A wrong code, a host who closed the room, or a different game version each fails with a clear message and returns to the join screen.
- **Playing together.**
  - Guests can do everything the host can in play: walk, gather, carry, craft, build, buy land, hire and manage workers, and claim Notebook goals. Coins, the Notebook, town bars and levels are shared.
  - Only the host can change **This town** settings. Guests see the **This device** tab only.
  - Each player's backpack is their own.
  - Other players show their name above their head in a player colour. When they are off-screen, an arrow at the screen edge points to them in that colour.
  - Tips, the tracked goal, panels, build mode and the camera stay personal to each player.
  - The world keeps running while anyone is in. Escape opens the menu but doesn't pause the town while guests are connected.
- **Drop in, drop out.**
  - Guests can join or leave at any time. A guest who leaves, or whose connection drops for 10 seconds, disappears from the world. Their backpack and position are kept in the host's town.
  - Rejoining from the same device brings the guest back as the same player with the same backpack.
  - The pause menu lists who is connected, and the host can remove a guest.
  - If the host quits or the connection is lost, guests see "The host closed the town" and return to the title screen.
- **The host owns the save.** Only the host's game saves, autosaves and exports. Guests never write a save. Guests' players are part of the host's save.
- **Save format 5.** Players gain a name and an "away" flag. Version 4 towns upgrade with their one player, unchanged.
- **New Co-op tips** for hosting and joining, in the existing Co-op Guide topic.

Not in this change: text chat, emotes, voice, a public server list, host migration, a dedicated server, guests saving their own copy, a relay (TURN) server, and phone or touch play.

## Capabilities

### New Capabilities

- `online-coop`: hosting a room, joining by code, the guest limit, keeping guests in step with the host's town, drop-in/drop-out, removing a guest, and what happens when the host leaves.
- `player-presence`: how players see each other: name tags, player colours, and edge arrows pointing at other players.

### Modified Capabilities

- `game-simulation`: players can join and leave a running town. A leaving player is kept as away, not removed.
- `save-game`: format 5 (player names and away players), upgrading version 4 towns, and guests never saving.
- `hud`: in co-op the pause menu doesn't pause the town, and it gains Invite friends, the connected players list, and Leave town for guests.
- `settings`: only the host sees and changes This town settings.
- `tips`: tips react only to the local player's own actions, and there are new Co-op tips.
- `mayor-notebook`: hiding the Notebook on a guest's screen is personal and doesn't change the town's setting.

## Impact

- **New dependency:** `peerjs`, using the free public PeerJS broker to introduce peers. After that, game traffic goes directly between browsers (WebRTC). No TURN relay, so a few strict networks won't connect.
- **Game layer:**
  - New `src/net/` for the connection, the wire protocol, host relay and guest mirror.
  - `session.ts` gains host and guest modes. Its hardcoded `LOCAL_PLAYER` checks become `session.playerId`.
  - Tips filter events by player.
  - `edgeArrowStore` merges arrow sources.
- **Sim:** `playerJoin` and `playerLeave` host commands, `name` and `away` on `Player`, away players skipped by movement and collision, and a v4→v5 migration.
- **UI:**
  - a Join screen and an Invite panel, built from the ui-foundation kit;
  - pause-menu changes, name tags and player-colour arrows;
  - the Settings page hiding This town for guests.
- **Renderers:** the player list subscribes to state so joiners appear. Guests interpolate between host updates.
- **Depends on:** all earlier changes (merged). There are no other in-flight changes.
