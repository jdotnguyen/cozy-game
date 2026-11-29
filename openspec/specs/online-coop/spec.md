# online-coop Specification

## Purpose
Lets up to 3 friends join a host's town over the internet and play in it together. The host's game stays the single source of truth for the town.

## Requirements

### Requirement: Offline until invited
A town SHALL stay fully offline until its player chooses Invite friends, and the title screen SHALL stay offline until the player chooses Join a friend. Before either, the game SHALL make no network connection for co-op.

#### Scenario: Solo play stays offline
- **WHEN** a player starts or continues a town and never chooses Invite friends
- **THEN** no co-op network connection is opened

### Requirement: Invite friends with a room code
Invite friends in the pause menu SHALL open the town as a room and show a 6-letter room code, with a Copy button. The code SHALL use only capital letters, with no look-alike letters (I, O), and SHALL be new each time the room opens. Stop inviting SHALL close the room and disconnect every guest.

#### Scenario: Open the room
- **WHEN** the host chooses Invite friends
- **THEN** a 6-letter code such as "KTRBWE" shows with a Copy button, and friends can join with it

#### Scenario: Stop inviting
- **WHEN** the host chooses Stop inviting with 2 guests connected
- **THEN** both guests return to the title screen with "The host closed the town", and the code no longer works

### Requirement: Join a friend
The title screen SHALL offer Join a friend. It SHALL ask for a room code, a name (1–16 characters, remembered on this device) and a character from the preset set. Codes SHALL be accepted in any letter case and with spaces ignored. On success the guest SHALL enter the host's town standing by the Town Square.

#### Scenario: Join by code
- **WHEN** a guest enters "ktr bwe", the name "Sam" and a character, then chooses Join
- **THEN** they appear in the host's town by the Town Square as Sam, with the chosen character

### Requirement: Clear join failures
A failed join SHALL leave the guest on the join screen with their entries kept and one clear message:
- an unknown or closed code: "No town found with that code."
- 3 guests already in: "This town is full."
- a different game version: "You and the host are on different versions. Both reload the page."
- no connection after 15 seconds: "Couldn't connect. Check your connection, or try another network."

#### Scenario: Town is full
- **WHEN** a 4th guest tries to join a room with 3 guests in it
- **THEN** they see "This town is full." and stay on the join screen

#### Scenario: Wrong code
- **WHEN** a guest enters a code no host has open
- **THEN** they see "No town found with that code."

### Requirement: The host's town is the truth
The host's game SHALL run the town's simulation. A guest's actions SHALL be sent to the host as commands and take effect only when the host's simulation applies them. The host SHALL apply each guest command as that guest's player, whatever player the message names. A rejected guest command SHALL show its reason to that guest only.

#### Scenario: Guest builds
- **WHEN** a guest places a cottage blueprint
- **THEN** the blueprint appears for every player once the host applies it, and the host pays for it from the shared coins

#### Scenario: Guest cannot act as someone else
- **WHEN** a guest's message carries a command naming the host's player
- **THEN** the host applies it as the guest's own player, or rejects it if the guest's player cannot do it

#### Scenario: Rejection shown to the guest
- **WHEN** a guest tries to place a building they can't afford
- **THEN** only that guest sees the reason as a notice

### Requirement: Guests stay in step
A joining guest SHALL receive the whole town, then updates at least 10 times a second while connected. Every player SHALL see the same town, and other players' movement SHALL look smooth. A guest's own walking SHALL respond to their keys at once and settle on the host's position without visible snapping in normal conditions.

#### Scenario: Same town for everyone
- **WHEN** the host chops a tree while a guest watches
- **THEN** the guest sees the tree fall and the logs drop, within half a second on a normal connection

#### Scenario: Responsive walking
- **WHEN** a guest holds W on a connection with 150 ms round trip
- **THEN** their character starts walking straight away and doesn't jump back when the host's updates arrive

### Requirement: Shared town, personal backpack
Coins, the Notebook, town bars, levels, buildings, land and townsfolk SHALL be shared by all players. Each player's backpack, active slot and carried item SHALL be their own. Crafted items SHALL go to the player who started the craft.

#### Scenario: Claim from a guest
- **WHEN** a guest claims a Notebook goal's reward
- **THEN** the shared coins rise for everyone, and the goal shows as claimed for everyone

### Requirement: Personal view
Each player's camera, build mode, open panels, tracked goal, tips and notices SHALL belong to their own screen and SHALL NOT appear on others' screens. Per-player events, such as a pickup or a panel opening, SHALL reach only the player they concern.

#### Scenario: Two build modes
- **WHEN** the host is in build mode and a guest is walking
- **THEN** the guest's screen stays in play mode, with their camera on their own character

### Requirement: The world doesn't pause for one player
While any guest is connected, Escape SHALL open the menu without pausing the town for anyone. With no guests connected, the host's pause SHALL work as in solo play.

#### Scenario: Guest opens the menu
- **WHEN** a guest presses Escape
- **THEN** their menu opens, and the town keeps running for them and everyone else

#### Scenario: Host alone
- **WHEN** the host has Invite friends open but nobody has joined, and presses Escape
- **THEN** the town pauses

### Requirement: Drop in and drop out
Guests SHALL be able to join and leave at any time. A guest who chooses Leave town, or whose connection is silent for 10 seconds, SHALL disappear from everyone's world, and their backpack and position SHALL be kept in the host's town. A guest rejoining the same town from the same device SHALL come back as the same player, with the same backpack, where they left.

#### Scenario: Rejoin keeps the backpack
- **WHEN** a guest with 12 logs leaves and rejoins the same town from the same device
- **THEN** they come back with 12 logs where they left

#### Scenario: Lost connection
- **WHEN** a guest's network goes down
- **THEN** after 10 seconds their character disappears for everyone, and other players see "Sam left"

### Requirement: Who's here
The pause menu SHALL list the connected players by name and colour. The host SHALL be able to remove a guest. A removed guest SHALL return to the title screen with "The host removed you from the town" and SHALL be able to join again only with a new code.

#### Scenario: Remove a guest
- **WHEN** the host removes Sam
- **THEN** Sam returns to the title screen with that message, and Sam's character disappears

### Requirement: When the host leaves
If the host quits, closes the tab, stops inviting, or can't be reached for 10 seconds, every guest SHALL return to the title screen with "The host closed the town". Nothing SHALL be saved on the guests' devices.

#### Scenario: Host closes the tab
- **WHEN** the host closes their browser tab with a guest in town
- **THEN** within 10 seconds the guest is on the title screen with "The host closed the town"

### Requirement: Joining and leaving notices
When a player joins or leaves, every other player SHALL see a gentle notice: "Sam joined" or "Sam left".

#### Scenario: Join notice
- **WHEN** Sam joins
- **THEN** the host and other guests see "Sam joined"

### Requirement: Guests' messages are checked
The host SHALL ignore any guest message that isn't a well-formed message of a known kind, or is larger than 64 KB. Guests sending more than 60 commands a second SHALL have the excess dropped. A bad message SHALL NOT change the town or end the host's game.

#### Scenario: Garbage message
- **WHEN** a guest sends a message that isn't valid
- **THEN** the host ignores it and the town carries on unchanged
