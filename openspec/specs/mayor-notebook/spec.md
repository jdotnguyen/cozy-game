# mayor-notebook Specification

## Purpose

An optional checklist of gentle goals that teaches the loop. It pays small rewards and never blocks a player who ignores it.

## Requirements

### Requirement: Goal checklist
The Mayor's Notebook SHALL show a short ordered list of goals that walk through the town's loop. Examples include:
- chop 5 logs
- build a sawmill
- sell planks
- build a cottage
- get a resident working
- build a forester's hut
- build a courier post
- craft a decoration
- fulfil a request

Each goal SHALL show progress toward completion.

#### Scenario: Goal progress
- **WHEN** the player has chopped 3 of 5 logs
- **THEN** the chop goal shows 3/5

#### Scenario: Economy goal
- **WHEN** a resident takes their first vacancy
- **THEN** the "get a resident working" goal completes

### Requirement: Goals complete from normal play
Goals SHALL complete whenever the condition is met through normal play, including before the goal is visible and while the Notebook is hidden.

#### Scenario: Completed early
- **WHEN** the player builds a sawmill before reaching that goal in the list
- **THEN** the goal shows as complete when it becomes visible

### Requirement: Small claimable rewards
Each completed goal SHALL offer a small coin reward that the player claims from the Notebook. Rewards SHALL be bonuses only: everything the Notebook teaches can be done without them.

#### Scenario: Claim reward
- **WHEN** the player claims a completed goal's reward
- **THEN** the coins are added and the goal is marked claimed

### Requirement: Optional and hideable
The Notebook SHALL be collapsible at any time, and SHALL be able to start hidden via an option on the setup screen. Hiding it SHALL NOT block, slow or penalise anything.

#### Scenario: Start hidden
- **WHEN** a town is started with the Notebook hidden
- **THEN** no Notebook panel shows, and the player can open it later from the interface
