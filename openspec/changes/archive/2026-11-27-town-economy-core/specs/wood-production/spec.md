# Spec Delta

## MODIFIED Requirements

### Requirement: Sawmill processing
A sawmill SHALL accept logs and, over a processing time, output planks, plus sawdust as a byproduct. It SHALL saw only while someone works it: a sawyer on duty at it, or the player standing within reach of it. Output SHALL wait in the sawmill until it is collected or delivered.

#### Scenario: Process logs
- **WHEN** the player deposits 10 logs into a sawmill and stays beside it
- **THEN** after processing, planks and sawdust are available to collect from it

#### Scenario: Unattended sawmill waits
- **WHEN** a sawmill holds logs, has no sawyer on duty, and the player walks away
- **THEN** sawing pauses, and resumes when the player returns or a sawyer arrives

## ADDED Requirements

### Requirement: Forester's hut
A forester's hut SHALL be a workplace whose foresters chop mature trees within a fixed radius of it. They gather the logs and saplings into the hut's store and replant saplings on free grass within the radius. The radius SHALL be shown while placing or moving the hut and in its Manage panel. Trees outside owned land MAY be chopped.

#### Scenario: Forester at work
- **WHEN** a forester's hut has a forester and mature trees within its radius
- **THEN** the forester fells them one by one and carries the logs into the hut's store

#### Scenario: Replanting
- **WHEN** the hut's store holds saplings and there is free grass within its radius
- **THEN** a forester plants saplings there
