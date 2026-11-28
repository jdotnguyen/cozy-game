# deliveries Specification

## Purpose
Moves goods around town without routes: buildings post what they need, full outputs ask to be stored, and couriers work through one shared queue in order.

## Requirements

### Requirement: Buildings post deliveries
The town SHALL keep one delivery queue. These buildings SHALL post deliveries to it:
- a blueprint, for each material still needed and not already on its way
- a sawmill, for logs while its queue is low
- a market stall, for ticked items while its stock is low
- any workplace whose output store fills past a set level, to store that output

Each delivery names an item, an amount and a destination. Where it comes from is chosen when a courier claims it.

#### Scenario: Blueprint needs planks
- **WHEN** the player places a cottage blueprint needing 16 planks and 4 stone
- **THEN** deliveries for planks and stone to that blueprint join the back of the queue

#### Scenario: Output fills up
- **WHEN** a forester's hut holds more logs than its store-at level and nothing has asked for them
- **THEN** a delivery to store those logs joins the queue

### Requirement: Oldest doable delivery first
A free courier SHALL claim the oldest delivery in the queue that can be done right now. Doable means:
- some source holds the item and it isn't already claimed by another courier (sources are workplace outputs, crates and storage sheds)
- the destination has room

The queue SHALL have no priorities. A delivery that can't be done SHALL keep its place, and couriers SHALL skip it until it can be done.

#### Scenario: Blocked delivery keeps its place
- **WHEN** the oldest delivery is planks for a blueprint, no planks exist anywhere, and a newer delivery of logs to the sawmill can be done
- **THEN** a courier takes the logs, and the planks delivery stays first in line

#### Scenario: Unreachable delivery (skipped for 30 seconds)
- **WHEN** the oldest delivery's source is walled in so a courier can't reach it, and a newer delivery can be done
- **THEN** couriers take the newer delivery, the jobs board says the older one can't be reached, and it is tried again 30 seconds later

#### Scenario: Claimed once
- **WHEN** two couriers are free and one delivery is doable
- **THEN** exactly one courier claims it

### Requirement: Couriers work from courier posts
Couriers SHALL be the staff of a courier post. A courier SHALL walk to the chosen source, pick up as much of the claimed amount as they can carry, walk to the destination and hand it over. They then return to the post or claim the next delivery.

#### Scenario: Courier fetches logs for the sawmill
- **WHEN** the sawmill posts a delivery for logs and a forester's hut holds logs
- **THEN** a courier carries logs from the hut to the sawmill

### Requirement: Staff fallback
If a doable delivery from a workplace's output stays unclaimed for the town's courier fallback delay, one of that workplace's on-duty staff SHALL carry it, then go back to work. Deliveries whose source is a crate or shed have no fallback and wait for a courier or the player.

#### Scenario: No courier post
- **WHEN** the sawmill posts a delivery for logs, the forester's hut holds logs, and no courier claims it within the fallback delay
- **THEN** a forester carries the logs to the sawmill

### Requirement: Player hand deliveries count
When the player delivers items by hand, the destination's queued deliveries SHALL shrink by the amount delivered, and finished ones are removed. A courier arriving with items no longer needed SHALL take them to storage instead.

#### Scenario: Player beats the courier
- **WHEN** a courier is on the way with 16 planks for a blueprint and the player delivers all 16 first
- **THEN** the blueprint's delivery is removed, and the courier takes the planks to the nearest storage with room

### Requirement: Cancelling a delivery
The player SHALL be able to cancel a queued delivery from the jobs board. A claimed delivery SHALL end there, and its courier takes what they carry to storage. If the destination still needs the item, it posts a new delivery at the back of the queue.

#### Scenario: Cancel a stuck delivery
- **WHEN** the player cancels the oldest delivery, which is blocked
- **THEN** it leaves the queue, and if still needed it reappears at the back

### Requirement: Nothing is lost
Items carried by a courier or staff member SHALL never disappear. If a carrier can't finish, because their workplace was removed, they were reassigned or it is the end of the day, the items SHALL go to storage, or be dropped as a pile if no storage has room.

#### Scenario: Reassigned mid-delivery
- **WHEN** the player removes a courier who is carrying 20 planks
- **THEN** the 20 planks end up in storage or as a pile, not lost

### Requirement: Recipe workplaces post deliveries
A staffed recipe workplace SHALL post deliveries for its chosen recipe's inputs, keeping up to 20 of each on hand. Its outputs SHALL ask to be stored once it holds 10 of an item. Goods in a recipe workplace's output SHALL be available to couriers like any other workplace output.

#### Scenario: Bakery wants wheat
- **WHEN** a bakery with a baker holds 4 wheat and the town stores wheat
- **THEN** deliveries are posted to bring the bakery up to 20 wheat

#### Scenario: Switching recipe
- **WHEN** a workshop switches from lanterns to flower pots
- **THEN** it stops asking for planks and asks for stone and saplings
