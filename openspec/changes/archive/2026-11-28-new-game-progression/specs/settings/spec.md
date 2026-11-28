# Spec Delta

## MODIFIED Requirements

### Requirement: Settings page with two tabs
The pause menu SHALL open a Settings page with two tabs:
- **This device:** music volume, sound-effects volume, ambient occlusion, Show tips, and a Reset tips button
- **This town:** courier fallback delay, morning rebalancing and Notebook visibility

#### Scenario: Open settings
- **WHEN** the player pauses and chooses Settings
- **THEN** the Settings page opens on the This device tab, and the This town tab is one click away

## ADDED Requirements

### Requirement: Show tips and Reset tips
Show tips SHALL default to on. Reset tips SHALL forget every seen tip and the welcome cards on this device, so they show again and the Guide starts empty. It SHALL say how many tips were reset.

#### Scenario: Reset
- **WHEN** the player has seen 6 tips and presses Reset tips
- **THEN** it reports 6 tips reset, the Guide is empty, and the build-mode tip shows again next time build mode opens
