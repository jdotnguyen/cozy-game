# asset-library Specification

## Purpose

Keeps every model from the project's chosen 3D packs available to the game by name, loaded only when shown, and browsable during development.

## Requirements

### Requirement: Complete model packs
The project SHALL carry every model, with every texture it uses and the pack's licence, from these Kenney packs: Survival, City Suburban, City Commercial, City Industrial, Nature, Mini Characters, Train, Car, Food, Furniture, Coaster and Watercraft. A fresh clone SHALL contain these files without needing the original downloads.

#### Scenario: Every downloaded model is present
- **WHEN** the asset import is run against the 12 downloaded packs
- **THEN** each model in each pack exists in the project under that pack, along with its textures and licence

#### Scenario: Fresh clone
- **WHEN** the repository is cloned on a machine with no downloaded packs and the game is started
- **THEN** all models are present and none fails to load

### Requirement: Safe, repeatable import
The asset import SHALL leave the existing asset files unchanged if any of the 12 packs is missing, and SHALL name the missing pack. Running it twice on the same packs SHALL produce identical files.

#### Scenario: Missing pack
- **WHEN** the import is run with one pack folder absent
- **THEN** it fails with a message naming that pack and the expected folder, and the existing asset files are untouched

#### Scenario: Re-run
- **WHEN** the import is run a second time with unchanged packs
- **THEN** no file in the project changes

### Requirement: Any model referable by name
Game code SHALL be able to show any imported model by naming its pack and model, without first registering it by hand. Naming a model that does not exist SHALL fail the project's type check.

#### Scenario: Use an unregistered model
- **WHEN** code asks for a Food Kit model that has no hand-written entry
- **THEN** the model is shown at its pack's scale

#### Scenario: Misspelled model
- **WHEN** code names a model that is not in the catalog
- **THEN** the type check reports an error

### Requirement: Models load on demand
The game SHALL download a model only when something on screen uses it. Adding packs to the library MUST NOT make the running game download more models.

#### Scenario: Unused packs
- **WHEN** a town that uses no Train Kit model is played
- **THEN** no Train Kit file is downloaded

### Requirement: Furniture sits on its tile
A Furniture Kit model SHALL be centred horizontally on the position where it is placed, and SHALL rotate about that centre.

#### Scenario: Rotated furniture
- **WHEN** a Furniture Kit model is placed on a tile and rotated
- **THEN** it stays centred on that tile

### Requirement: Development asset browser
Development builds SHALL provide an asset browser at the `?assets` address that lists every imported model with a preview, searchable by name and filterable by pack. Production builds SHALL NOT include it.

#### Scenario: Search
- **WHEN** a developer types "boat" into the browser's search box
- **THEN** only models whose names contain "boat" are listed, each with its pack

#### Scenario: Inspect a model
- **WHEN** a developer selects a model
- **THEN** its full id (which can be copied), its size in tiles, and a preview on the tile grid beside a character are shown

#### Scenario: Broken model
- **WHEN** one model fails to load in the browser
- **THEN** that entry shows an error and the rest of the browser keeps working

#### Scenario: Production build
- **WHEN** a production build is opened with `?assets`
- **THEN** the normal title screen appears
