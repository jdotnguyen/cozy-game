# Spec Delta

## MODIFIED Requirements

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

### Requirement: Small claimable rewards
Each completed goal SHALL offer a small coin reward and a boost to its bar, both claimed from the Notebook. Rewards SHALL be bonuses only: everything the Notebook teaches can be done without them.

#### Scenario: Claim reward
- **WHEN** the player claims a completed goal's reward
- **THEN** the coins are added, its bar gets the boost, and the goal is marked claimed

## ADDED Requirements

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
