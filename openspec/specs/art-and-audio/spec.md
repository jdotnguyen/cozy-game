# art-and-audio Specification

## Purpose

Keeps the game visually consistent and cute, using Kenney assets at matching scales, and gives it a gentle cozy soundscape.

## Requirements

### Requirement: Consistent Kenney art set
The game's 3D models SHALL come from the chosen Kenney packs:
- Survival Kit as the main source for trees, stumps, logs, rocks, tools, crates and benches
- City Kit Suburban and City Kit Commercial for houses and shop pieces
- Mini Characters for people
- Nature Kit only to fill gaps (flowers, bushes, extra tree types)

Nature Kit colours SHALL be remapped to the shared palette so they match the other packs.

#### Scenario: Recoloured Nature Kit prop
- **WHEN** a Nature Kit flower is shown next to Survival Kit trees
- **THEN** its colours come from the shared palette, not Nature Kit's original colours

### Requirement: Unified scale
All models SHALL be placed on one shared tile grid, using a scale factor per pack. Characters SHALL stand about two-thirds the height of a one-storey house, for a toy-like look.

#### Scenario: Side-by-side lineup
- **WHEN** a character, a suburban house, a Survival Kit tree and a crate are placed next to each other
- **THEN** the character is about two-thirds the house's height, and each object fills its intended tile footprint

### Requirement: Assembled production buildings
The sawmill, carpentry bench, market stall and storage shed SHALL be small structures assembled from kit pieces (for example a workbench under a timber frame, or a stall with awnings and parasols), not industrial factory models.

#### Scenario: Sawmill appearance
- **WHEN** a sawmill is built
- **THEN** it appears as a small timber-built structure, sized for a village rather than a factory

### Requirement: Soft lighting style
The scene SHALL use soft directional sun shadows, light ambient occlusion and gentle colour grading. It SHALL NOT use outline shaders or heavy post-processing. It SHALL hold a playable frame rate on a typical laptop with integrated graphics.

#### Scenario: Integrated-GPU frame rate
- **WHEN** a medium map with a developed slice town is shown on a laptop with integrated graphics
- **THEN** it renders at a playable frame rate, targeting 60 fps and never sustained below 30

### Requirement: Sound
Actions (chop, pick up, place, build complete, coin pop, UI clicks) SHALL play Kenney sound effects. Gentle background music from CC0 or similarly free-licence tracks SHALL play, with separate volume controls for music and effects.

#### Scenario: Coin pop sound
- **WHEN** goods are sold
- **THEN** the coin-pop sound plays at the effects volume

### Requirement: Credits
The game SHALL include a credits screen naming Kenney and every third-party music source with its licence.

#### Scenario: Credits listed
- **WHEN** the player opens credits from the title screen
- **THEN** Kenney and each music source are listed with their licence
