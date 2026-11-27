# save-game Specification

## Purpose

Keeps towns between sessions: automatic saving in the browser, a town list to continue from, and save files the player can export and import as backups.

## Requirements

### Requirement: Autosave
The game SHALL automatically save the current town to browser storage at a regular interval and when the page is hidden or closed.

#### Scenario: Resume after closing the tab
- **WHEN** the player closes the tab and reopens the game
- **THEN** the town can be continued from its most recent autosave

### Requirement: Complete and versioned save
A save SHALL contain everything needed to restore the town exactly:
- seed and settings
- land ownership
- buildings and their stored items
- blueprints and delivered materials
- trees and growth timers
- townsfolk and their jobs
- players and backpacks
- coins, charm, requests, Notebook progress and time of day

Each save SHALL carry a format version number.

#### Scenario: Round trip
- **WHEN** a town is saved and then loaded
- **THEN** the loaded state equals the saved state

### Requirement: Multiple towns
The title screen SHALL list saved towns. From the list the player SHALL be able to continue a town, start a new one or delete one. Deleting SHALL require confirmation.

#### Scenario: Continue a town
- **WHEN** the player picks a town from the list
- **THEN** that town loads where it was left

### Requirement: Export and import
The player SHALL be able to export a town to a downloadable file and import such a file back. Importing an invalid or newer-version file SHALL fail with a clear message and SHALL NOT change any existing town.

#### Scenario: Import backup
- **WHEN** the player imports a previously exported file
- **THEN** the town appears in the town list and can be played

#### Scenario: Corrupt file
- **WHEN** the player imports a file that is not a valid save
- **THEN** an error message is shown and the existing saves are unchanged
