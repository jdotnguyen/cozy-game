# art-and-audio Specification

## Purpose

Keeps the game visually consistent and cute, using Kenney assets at matching scales, and gives it a gentle cozy soundscape.

## Requirements

### Requirement: Consistent Kenney art set
The game's 3D models SHALL come from the chosen Kenney packs:
- Survival Kit as the main source for trees, stumps, logs, rocks, tools, crates and benches
- City Kit Suburban, City Kit Commercial and City Kit Industrial for houses, shops and workshops
- Mini Characters for people
- Nature Kit only to fill gaps (flowers, bushes, crops, extra tree types)
- Food Kit and Furniture Kit for goods and furnishings
- Train Kit, Car Kit and Watercraft Kit for vehicles and boats
- Coaster Kit for stalls and attractions

Nature Kit and Furniture Kit colours SHALL be remapped to the shared palette so they match the other packs.

#### Scenario: Recoloured Nature Kit prop
- **WHEN** a Nature Kit flower is shown next to Survival Kit trees
- **THEN** its colours come from the shared palette, not Nature Kit's original colours

#### Scenario: Recoloured Furniture Kit prop
- **WHEN** a Furniture Kit table is shown next to a Survival Kit crate
- **THEN** its colours come from the shared palette, not Furniture Kit's original colours

### Requirement: Unified scale
All models SHALL be placed on one shared tile grid, using a scale factor per pack. Characters SHALL stand about two-thirds the height of a one-storey house, for a toy-like look.

#### Scenario: Side-by-side lineup
- **WHEN** a character, a suburban house, a Survival Kit tree and a crate are placed next to each other
- **THEN** the character is about two-thirds the house's height, and each object fills its intended tile footprint

#### Scenario: Vehicles beside people
- **WHEN** a car, a locomotive, a character and a one-storey house are placed next to each other
- **THEN** the car is about as tall as the character and about two tiles long, and the locomotive is taller than the car and no taller than the house

#### Scenario: Furnishings and food
- **WHEN** a chair, a piece of food and a character are placed next to each other
- **THEN** the chair is shorter than the character, and the food is narrower than half a tile

#### Scenario: Stalls, boats and track
- **WHEN** a food stall, a small fishing boat and a straight train track piece are placed on the grid
- **THEN** the stall's body covers two by two tiles and stands taller than a character, the boat is two to three tiles long, and the track is one tile wide

### Requirement: Assembled production buildings
The sawmill, carpentry bench, market stall, storage shed, forester's hut, courier post and Town Square SHALL be small structures assembled from kit pieces, not industrial factory models. Examples are a workbench under a timber frame, a stall with awnings and parasols, a hut with a log pile and axe, a post with crates and a signpost, and a paved plaza with benches.

#### Scenario: Sawmill appearance
- **WHEN** a sawmill is built
- **THEN** it appears as a small timber-built structure, sized for a village rather than a factory

#### Scenario: Forester's hut appearance
- **WHEN** a forester's hut is built
- **THEN** it appears as a small timber hut with a log pile and tools, at village scale

### Requirement: Soft lighting style
The scene SHALL use soft directional sun shadows, light ambient occlusion and gentle colour grading. It SHALL NOT use outline shaders or heavy post-processing. It SHALL hold a playable frame rate on a typical laptop with integrated graphics.

#### Scenario: Integrated-GPU frame rate
- **WHEN** a medium map with a developed slice town is shown on a laptop with integrated graphics
- **THEN** it renders at a playable frame rate, targeting 60 fps and never sustained below 30

### Requirement: Sound
Actions (chop, pick up, place, build complete, coin pop) SHALL play Kenney sound effects. UI buttons SHALL play a Kenney interface sound chosen by the button's kind:
- confirming, a go button, plays a confirm sound
- cancelling or going back plays a back sound
- switching a toggle or tab plays a toggle sound
- opening a panel plays an open sound
- closing a panel plays a close sound
- any other button plays the plain click

Gentle background music from CC0 or similarly free-licence tracks SHALL play, with separate volume controls for music and effects.

#### Scenario: Coin pop sound
- **WHEN** goods are sold
- **THEN** the coin-pop sound plays at the effects volume

#### Scenario: Confirm and cancel sound different
- **WHEN** the player clicks a confirm button and then a cancel button
- **THEN** each plays a different interface sound at the effects volume

#### Scenario: Opening and closing a panel
- **WHEN** the player opens the Notebook and then closes it
- **THEN** an open sound plays first, then a close sound

#### Scenario: Ordinary button
- **WHEN** the player clicks a button with no special kind
- **THEN** the plain click sound plays

### Requirement: Credits
The game SHALL include a credits screen naming Kenney, each Kenney 3D pack in the project, every third-party music source and every bundled font, each with its licence.

#### Scenario: Credits listed
- **WHEN** the player opens credits from the title screen
- **THEN** Kenney, all of its 3D packs in the project, each music source and each bundled font are listed with their licence

#### Scenario: Font credited
- **WHEN** the credits screen is shown
- **THEN** Fredoka is listed with its SIL Open Font License
