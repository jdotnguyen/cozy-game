# workplaces Specification

## Purpose
Buildings that need hands hire the town's residents. Each one measures its own demand, posts vacancies when it needs more staff, and can be inspected and managed by the player.

## Requirements

### Requirement: Workplaces have staff slots
The forester's hut, sawmill, market stall and courier post SHALL be workplaces. Each SHALL have a fixed number of staff slots and a staff limit between 0 and that number, starting at the maximum. A workplace SHALL never employ more residents than its staff limit.

#### Scenario: Slots on a new workplace
- **WHEN** a forester's hut finishes construction
- **THEN** it has no staff, and its staff limit equals its number of slots

#### Scenario: Limit caps staff
- **WHEN** the player lowers a workplace's staff limit below its current staff
- **THEN** the most recently hired unpinned workers become jobless until staff equals the limit, then pinned workers if still needed

### Requirement: Workplaces produce only when worked
A workplace SHALL do its work only while a staff member is on duty at it, or while the player works it by hand.

#### Scenario: Unstaffed and unattended
- **WHEN** a workplace has no staff on duty and the player is elsewhere
- **THEN** it does no work, and its card says it needs staff

### Requirement: Demand
Every workplace SHALL measure its workload: what is waiting for it to do. Examples: mature trees within a forester's hut's radius, logs queued at the sawmill, ticked stock at the stall, and deliveries waiting for couriers. Workload SHALL be smoothed over a short window, so brief spikes and dips do not change staffing.

#### Scenario: Spike ignored
- **WHEN** the sawmill's queued logs jump for a few seconds and then return to zero
- **THEN** the sawmill posts no vacancy

#### Scenario: Sustained workload
- **WHEN** the sawmill keeps a queue of logs for longer than the smoothing window
- **THEN** it wants a sawyer

### Requirement: Vacancies
A workplace SHALL post a vacancy when its smoothed workload calls for more staff than it has and has asked for, up to its staff limit. When the workload falls, it SHALL withdraw its newest unfilled vacancies. Staff are never dismissed during the day because demand fell.

#### Scenario: Post and withdraw
- **WHEN** a sawmill's demand rises enough to want a sawyer and later falls to nothing before anyone is hired
- **THEN** a vacancy appears and is later withdrawn

### Requirement: Jobless residents fill the oldest vacancy
A resident without a workplace SHALL take the oldest open vacancy in town, and walk to that workplace. Vacancies SHALL have no priorities, and distance SHALL NOT change the order.

#### Scenario: Oldest first
- **WHEN** the sawmill posted a vacancy before the stall did, and one resident becomes jobless
- **THEN** that resident takes the sawmill's vacancy

#### Scenario: Nothing to fill
- **WHEN** a resident is jobless and there are no open vacancies
- **THEN** the resident waits at the Town Square during the day

### Requirement: Morning rebalancing
At the start of each workday, workers that the town placed SHALL leave workplaces whose demand no longer needs them, then take open vacancies, oldest first. Pinned workers SHALL never be moved by rebalancing. The town setting "Morning rebalancing" SHALL turn this off.

#### Scenario: Demand moved overnight
- **WHEN** two foresters were hired yesterday, the forest around their hut is now cleared, and the sawmill has a vacancy
- **THEN** at dawn one forester leaves the hut and takes the sawmill's vacancy

#### Scenario: Pinned stays
- **WHEN** the player assigned a sawyer by hand and the sawmill has no work that morning
- **THEN** the sawyer stays at the sawmill

### Requirement: Manual staffing
The player SHALL be able to assign a resident to a workplace with a free slot under its staff limit, remove a worker (who becomes jobless), and pin or unpin a worker. A hand assignment SHALL pin the worker.

#### Scenario: Assign from the jobless pool
- **WHEN** the player opens a stall's Manage panel and assigns a jobless resident
- **THEN** that resident works at the stall and is pinned

#### Scenario: Remove
- **WHEN** the player removes a forester from the hut
- **THEN** the forester becomes jobless, drops anything they carry into the delivery system, and takes the oldest open vacancy at another workplace if any. They are not hired back at the hut until the next morning

#### Scenario: Slot full
- **WHEN** the player tries to assign a resident to a workplace already at its staff limit
- **THEN** the command is rejected with the reason, and nothing changes

### Requirement: Business card
When the player is next to a workplace, a card SHALL show its name, its staff with their portraits, open vacancies and today's figure: trees felled, planks sawn, coins taken or deliveries made. When the workplace can't work, the card SHALL also say why, for example "Needs staff" or "Output full: build a crate".

#### Scenario: Walking up to the sawmill
- **WHEN** the player walks up to a staffed sawmill
- **THEN** a card shows "Sawmill", the sawyer's portrait and name, and the planks sawn today

### Requirement: Manage panel
Pressing F next to a workplace, or clicking it, SHALL open its Manage panel. The panel SHALL show staff and vacancies with remove, pin and assign controls, the staff limit with controls to raise and lower it, and today's and yesterday's figures.

#### Scenario: Open Manage
- **WHEN** the player stands at a courier post and presses F
- **THEN** the courier post's Manage panel opens in the world beside it

### Requirement: Jobs board
Pressing J, or the Jobs button, SHALL open a town jobs board. It SHALL list every vacancy (open, or filled and by whom), and every queued delivery with its state. Closing an open vacancy SHALL lower that workplace's staff limit by one. Entries SHALL NOT be reorderable.

#### Scenario: Close a vacancy
- **WHEN** the player closes the stall's open vacancy on the jobs board
- **THEN** the vacancy disappears, and the stall's staff limit drops by one
