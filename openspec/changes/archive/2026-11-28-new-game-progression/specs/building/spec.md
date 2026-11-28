# Spec Delta

## MODIFIED Requirements

### Requirement: Build mode toggle
Pressing B or the HUD Build button SHALL toggle build mode. Build mode SHALL show a menu of buildable items with their material costs, and a Decorations section grouped by set with coin prices. Items the player has not yet unlocked SHALL be shown as locked with what unlocks them (for example "Nature tier 1"). The entry a tracked goal needs SHALL be marked.

#### Scenario: Open build menu
- **WHEN** the player presses B
- **THEN** build mode opens with the buildable items and their costs, and pressing B again closes it

#### Scenario: Locked decoration set
- **WHEN** Culture has not reached tier 1
- **THEN** the Statues set shows as locked with "Culture tier 1"
