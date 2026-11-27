# camera Specification

## Purpose

Shows the town from a fixed isometric angle that follows the player, keeps the player visible behind buildings, and allows panning in build mode.

## Requirements

### Requirement: Fixed isometric follow camera
The camera SHALL use a fixed isometric angle and orthographic projection, centred on the player character. It SHALL NOT rotate.

#### Scenario: Camera follows player
- **WHEN** the player walks across the map
- **THEN** the view stays centred on the character at the same angle

### Requirement: Zoom
The player SHALL be able to zoom in and out with the mouse wheel, within fixed minimum and maximum limits, while staying centred on the player.

#### Scenario: Zoom limits
- **WHEN** the player keeps scrolling out
- **THEN** zoom stops at the maximum zoom-out level and the view stays centred

### Requirement: Build-mode panning
In build mode the camera SHALL detach from the player and pan with the mouse. Panning SHALL be limited to owned land plus a small margin. On leaving build mode, the camera SHALL glide back to centre on the player.

#### Scenario: Pan and return
- **WHEN** the player enters build mode, pans to a far corner of their land, then exits build mode
- **THEN** the camera glides back until it is centred on the character

#### Scenario: Pan limit
- **WHEN** the player tries to pan beyond owned land
- **THEN** the camera stops at the owned-land boundary plus margin

### Requirement: Fading objects that block the view
Any building or tall object between the camera and the player character SHALL become partially transparent while it hides the character. It SHALL return to opaque once it no longer does.

#### Scenario: Walking behind a house
- **WHEN** the character walks behind a house from the camera's point of view
- **THEN** the house fades so the character remains visible, and becomes opaque again after the character leaves
