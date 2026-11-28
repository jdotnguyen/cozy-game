# Spec Delta

## MODIFIED Requirements

### Requirement: Cottages bring residents
Completing a home SHALL bring new townsfolk to live in it: one for a cottage and two for a townhouse. They arrive along the road. Each townsperson has a name, a Mini Characters model and one quirk.

#### Scenario: Move-in
- **WHEN** a cottage finishes construction
- **THEN** a named townsperson walks in along the road, takes up residence, and takes the oldest open vacancy if there is one

#### Scenario: Townhouse
- **WHEN** a townhouse finishes construction
- **THEN** two named townsfolk arrive and both live there

### Requirement: Workers do their jobs on their own
Workers SHALL do their workplace's work continuously, visibly carrying items, without player input:
- foresters chop and replant
- sawyers saw
- stall keepers sell
- couriers deliver

A worker who cannot proceed SHALL wait at their workplace, show a small idle indicator with the reason, and resume automatically when possible. Examples are nothing to chop, or an output store that is full.

#### Scenario: Chopper with no trees
- **WHEN** every tree within a forester's hut's radius is a stump
- **THEN** its foresters idle with an indicator and resume chopping when a tree regrows

## ADDED Requirements

### Requirement: Daily routine
Townsfolk SHALL keep a daily routine. At dawn they walk from home to their workplace, or to the Town Square if jobless. During the day they work. At dusk they finish what they are doing, hand in or store anything they carry, and walk home. They stay home at night.

#### Scenario: Dusk
- **WHEN** dusk falls while a courier is carrying planks
- **THEN** the courier finishes or stores the delivery, then walks home

#### Scenario: Dawn
- **WHEN** dawn breaks
- **THEN** every resident leaves home for their workplace or the Town Square

## REMOVED Requirements

### Requirement: Learning a job by watching
**Reason**: Workers no longer learn particular jobs. Every resident can work at any workplace, and workplaces hire according to demand.
**Migration**: Residents in existing towns become jobless and are hired through vacancies. Offers still pending are discarded.

### Requirement: Job unlock is remembered
**Reason**: There are no jobs to unlock. Workplace buildings unlock through the build menu.
**Migration**: The saved list of learned jobs is dropped from saves.

### Requirement: Job work areas
**Reason**: Painted work areas and courier routes are replaced by the forester's hut radius and the town delivery queue.
**Migration**: Existing work areas and routes are dropped from saves. Choppers and planters become jobless. Build a forester's hut where they used to work.
