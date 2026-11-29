# player-presence Specification

## Purpose
Helps players in a shared town tell each other apart and find each other: name tags, a colour for each player, and edge arrows that point at players who are off-screen.

## Requirements

### Requirement: Player colours
Each player in a room SHALL have a colour of their own: the host's is sun, the guests' are sky, coral and green, given in join order. A rejoining guest SHALL get a free colour, which need not be the one they had before. Colours SHALL come from the UI palette.

#### Scenario: Three players
- **WHEN** the host and two guests are in a town
- **THEN** the host is sun, the first guest sky and the second coral

### Requirement: Name tags
While a town has more than one player, every other player's character SHALL show their name above their head on a small tag in their colour. A player SHALL NOT see a tag over their own character. Tags SHALL NOT block clicks or hide panels.

#### Scenario: See a friend's name
- **WHEN** Sam walks near the host
- **THEN** the host sees "Sam" on a sky tag above Sam's character, and Sam sees the host's name above theirs

### Requirement: Arrows to other players
When another player is off-screen, an arrow in their colour, with their name's first letter, SHALL sit at the screen edge pointing toward them. It SHALL disappear when they come into view. These arrows SHALL show alongside the tracked goal's arrow, not replace it.

#### Scenario: Friend off-screen
- **WHEN** Sam walks off the host's screen to the south-west while the host tracks a goal to the north
- **THEN** the host sees a sky "S" arrow at the south-west edge and the goal arrow at the north edge

### Requirement: Solo play unchanged
With only one player in a town, no name tags or player arrows SHALL show.

#### Scenario: Solo
- **WHEN** a player plays a town alone
- **THEN** there are no name tags or player arrows
