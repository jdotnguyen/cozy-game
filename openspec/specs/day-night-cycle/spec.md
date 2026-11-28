# day-night-cycle Specification

## Purpose

A time-of-day cycle that changes lighting and mood, and drives scheduled quirks, without ever pressuring the player.

## Requirements

### Requirement: Continuous day cycle
The game SHALL run a repeating in-game day of fixed real-time length with dawn, day, dusk and night phases. The current time SHALL be shown in the interface.

#### Scenario: Day advances
- **WHEN** a full in-game day of play time passes
- **THEN** the cycle returns to the same time of day

### Requirement: Lighting follows time of day
Lighting and colour grading SHALL change with the time of day: warm in daytime and cool blue at night. Placed lamps and lit windows SHALL glow after dusk.

#### Scenario: Night lighting
- **WHEN** the time reaches night
- **THEN** the scene is graded cool blue and lamps glow

### Requirement: Time of day only affects mood
Time of day SHALL NOT change player speed, production rates or prices. It SHALL NOT impose stamina, sleep or curfews on the player. Night SHALL stay readable enough to play normally. The only exception is that townsfolk keep a daily routine and are off duty at night. The player can still work any workplace by hand at night.

#### Scenario: Working at night
- **WHEN** the player chops trees and runs the sawmill at night
- **THEN** yields and speeds are identical to daytime

#### Scenario: Townsfolk rest at night
- **WHEN** night falls
- **THEN** workers go home, and their workplaces wait for morning unless the player works them by hand
