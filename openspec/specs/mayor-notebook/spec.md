# mayor-notebook Specification

## Purpose

An optional checklist of gentle goals that teaches the loop. It pays small rewards and never blocks a player who ignores it.

## Requirements

### Requirement: Goal checklist
The Mayor's Notebook SHALL show a short ordered list of goals that walk through the town's loop. Examples include:
- chop 5 logs
- sell planks
- build a cottage
- paint a path
- build a carpentry bench and craft a decoration
- fulfil a request
- have more residents working
- decorate the Town Square
- buy more land

Each goal SHALL show progress toward completion and the bar it belongs to. In a town that started with a starter town, goals to build something the starter town already provides (a sawmill, a market stall, a forester's hut, a courier post, getting a first resident working) SHALL be skipped. In other towns they SHALL stay in the list.

#### Scenario: Goal progress
- **WHEN** the player has chopped 3 of 5 logs
- **THEN** the chop goal shows 3/5

#### Scenario: Economy goal
- **WHEN** a resident takes their first vacancy
- **THEN** the "get a resident working" goal completes

#### Scenario: Starter town skips built goals
- **WHEN** a town starts with the starter town
- **THEN** "Build a sawmill" never appears in the Notebook, and the list starts with goals the town still needs

### Requirement: Goals complete from normal play
Goals SHALL complete whenever the condition is met through normal play, including before the goal is visible and while the Notebook is hidden.

#### Scenario: Completed early
- **WHEN** the player builds a sawmill before reaching that goal in the list
- **THEN** the goal shows as complete when it becomes visible

### Requirement: Small claimable rewards
Each completed goal SHALL offer a small coin reward and a boost to its bar, both claimed from the Notebook. Rewards SHALL be bonuses only: everything the Notebook teaches can be done without them.

#### Scenario: Claim reward
- **WHEN** the player claims a completed goal's reward
- **THEN** the coins are added, its bar gets the boost, and the goal is marked claimed

### Requirement: Optional and hideable
The Notebook SHALL be collapsible at any time, and SHALL be able to start hidden via an option on the setup screen. Hiding it SHALL NOT block, slow or penalise anything.

#### Scenario: Start hidden
- **WHEN** a town is started with the Notebook hidden
- **THEN** no Notebook panel shows, and the player can open it later from the interface

### Requirement: Goals and Guide tabs
The Notebook panel SHALL have two tabs: Goals (the checklist) and Guide (seen tips). It SHALL open on Goals. N SHALL still show and hide the whole panel.

#### Scenario: Switch to the Guide
- **WHEN** the player clicks Guide in the open Notebook
- **THEN** the Guide's topics show in place of the goals

### Requirement: Click a goal to track it
Clicking a goal's text SHALL track or untrack it (objective-tracking spec). A finished goal's claim button SHALL still claim it.

#### Scenario: Track from the list
- **WHEN** the player clicks "Build a cottage"
- **THEN** the goal is marked as tracked

### Requirement: Bakery and visitor goals
The Notebook SHALL include "Bake 10 bread" (for Industry) and "Welcome 10 visitors" (for Tourism), after "Have 4 residents working". Tracking "Bake 10 bread" SHALL point at a bakery, or at the Build button while there is none. Tracking "Welcome 10 visitors" SHALL point at the Town Square.

#### Scenario: Bread goal
- **WHEN** the town's bakeries have made 10 bread
- **THEN** "Bake 10 bread" is complete

#### Scenario: Visitors goal
- **WHEN** the tenth visitor arrives
- **THEN** "Welcome 10 visitors" is complete

### Requirement: Guests hide the Notebook for themselves
On a guest's screen, showing or hiding the Notebook SHALL affect only that screen. It SHALL NOT change the town's Notebook visibility setting. A guest's Notebook SHALL start as the town's setting says.

#### Scenario: Guest hides it
- **WHEN** a guest presses N to hide the Notebook while the host's Notebook is open
- **THEN** the guest's Notebook hides, the host's stays open, and the town's setting is unchanged
