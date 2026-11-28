# Spec Delta

## MODIFIED Requirements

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
