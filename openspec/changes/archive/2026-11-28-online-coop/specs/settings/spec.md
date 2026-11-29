# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Only the host changes town settings
The simulation SHALL apply a town-setting command only from the town's host player. A guest's town-setting command SHALL be rejected and leave the setting unchanged.

#### Scenario: Guest command rejected
- **WHEN** a guest's game sends a command turning morning rebalancing off
- **THEN** it is rejected, and rebalancing stays on
