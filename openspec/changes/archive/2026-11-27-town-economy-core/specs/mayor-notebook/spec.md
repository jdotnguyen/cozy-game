# Spec Delta

## MODIFIED Requirements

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
