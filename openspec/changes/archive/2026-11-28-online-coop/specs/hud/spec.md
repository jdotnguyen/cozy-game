# Spec Delta

## MODIFIED Requirements

### Requirement: Pause menu
Pressing Escape SHALL open a menu. With no guests connected, it SHALL pause the simulation. It contains resume, Settings (the Settings page), Invite friends, export save, and quit to title. While guests are connected it SHALL not pause the simulation and SHALL also list the players in town. On a guest's screen it SHALL contain resume, Settings, the players in town and Leave town, with no export or Invite friends.

#### Scenario: Pause
- **WHEN** the player presses Escape during solo play
- **THEN** the simulation pauses and the pause menu opens

#### Scenario: Guest menu
- **WHEN** a guest presses Escape
- **THEN** the menu opens with Resume, Settings, the players in town and Leave town, and the town keeps running

## ADDED Requirements

### Requirement: Invite panel
Invite friends SHALL ask for the host's name (1–16 characters, remembered on this device, default "Mayor"), then show the room code with a Copy button, how many guests have joined out of 3, and Stop inviting. While the room is open, a small chip in the top bar SHALL show the code and the number of players, and clicking it SHALL reopen the panel.

#### Scenario: Copy the code
- **WHEN** the host chooses Copy
- **THEN** the code is on the clipboard and the button briefly reads "Copied"

#### Scenario: Room chip
- **WHEN** the room is open with 2 guests
- **THEN** the top bar shows the code and "3 players"
