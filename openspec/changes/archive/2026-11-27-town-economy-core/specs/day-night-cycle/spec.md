# Spec Delta

## MODIFIED Requirements

### Requirement: Time of day only affects mood
Time of day SHALL NOT change player speed, production rates or prices. It SHALL NOT impose stamina, sleep or curfews on the player. Night SHALL stay readable enough to play normally. The only exception is that townsfolk keep a daily routine and are off duty at night. The player can still work any workplace by hand at night.

#### Scenario: Working at night
- **WHEN** the player chops trees and runs the sawmill at night
- **THEN** yields and speeds are identical to daytime

#### Scenario: Townsfolk rest at night
- **WHEN** night falls
- **THEN** workers go home, and their workplaces wait for morning unless the player works them by hand
