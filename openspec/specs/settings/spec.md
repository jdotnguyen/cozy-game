# settings Specification

## Purpose
One place for the player's options: settings that belong to this browser, and settings that belong to a town and travel with its save.

## Requirements

### Requirement: Settings page with two tabs
The pause menu SHALL open a Settings page with two tabs:
- **This device:** music volume, sound-effects volume, ambient occlusion, Show tips, and a Reset tips button
- **This town:** courier fallback delay, morning rebalancing and Notebook visibility

On a guest's screen the Settings page SHALL show only the This device tab, because town settings belong to the host.

#### Scenario: Open settings
- **WHEN** the player pauses and chooses Settings
- **THEN** the Settings page opens on the This device tab, and the This town tab is one click away

#### Scenario: Guest settings
- **WHEN** a guest opens Settings
- **THEN** only the This device tab shows

### Requirement: Explained settings with defaults
Every setting SHALL show a one-line description and its default value, and SHALL have a control that resets it to that default.

#### Scenario: Reset one setting
- **WHEN** the player has set the courier fallback delay to 90 seconds and presses its reset
- **THEN** it returns to its default of 30 seconds

### Requirement: Device settings stay on the device
This device settings SHALL be stored in the browser and apply to every town played in it. They SHALL NOT be part of any save.

#### Scenario: Another town
- **WHEN** the player lowers the music volume and then opens a different town
- **THEN** the music is still at the lowered volume

### Requirement: Town settings belong to the town
This town settings SHALL be stored in the town's save, travel with an exported save, and change the game only through simulation commands. The courier fallback delay SHALL range from 10 to 120 seconds, with a default of 30. Morning rebalancing SHALL default to on. Most visitors at once SHALL range from 0 to 20, with a default of 8. The auto-sell keep level SHALL range from 10 to 99, with a default of 40, and SHALL be shown only once the town has Auto-sell surplus.

#### Scenario: Exported town keeps its settings
- **WHEN** a town with rebalancing turned off is exported and imported
- **THEN** the imported town still has rebalancing off

#### Scenario: Out of range
- **WHEN** a command sets the courier fallback delay to 5 seconds
- **THEN** it is rejected, and the setting is unchanged

#### Scenario: Visitors off
- **WHEN** the player sets Most visitors at once to 0
- **THEN** no visitors arrive in that town

#### Scenario: Keep level hidden
- **WHEN** the town hasn't reached Commerce tier 4
- **THEN** the This town tab doesn't show the auto-sell keep level

### Requirement: Town settings when creating a town
The new-town screen SHALL have a collapsed "Advanced" section with the same This town settings, their descriptions and defaults. Values chosen there SHALL apply to the new town.

#### Scenario: Set before starting
- **WHEN** the player opens Advanced, turns morning rebalancing off and starts the town
- **THEN** the new town starts with morning rebalancing off

### Requirement: Show tips and Reset tips
Show tips SHALL default to on. Reset tips SHALL forget every seen tip and the welcome cards on this device, so they show again and the Guide starts empty. It SHALL say how many tips were reset.

#### Scenario: Reset
- **WHEN** the player has seen 6 tips and presses Reset tips
- **THEN** it reports 6 tips reset, the Guide is empty, and the build-mode tip shows again next time build mode opens

### Requirement: Only the host changes town settings
The simulation SHALL apply a town-setting command only from the town's host player. A guest's town-setting command SHALL be rejected and leave the setting unchanged.

#### Scenario: Guest command rejected
- **WHEN** a guest's game sends a command turning morning rebalancing off
- **THEN** it is rejected, and rebalancing stays on
