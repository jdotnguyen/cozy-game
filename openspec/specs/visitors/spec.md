# visitors Specification

## Purpose
Brings people from outside the town to shop at its stalls and enjoy its square: visitors arrive through gateways by day, buy what they want, rest, and leave, and how well they are served drives Tourism.

## Requirements

### Requirement: Visitors arrive through gateways
During visiting hours, visitors SHALL arrive one at a time at each gateway, more often as Tourism's tier rises. The road's entry on the map edge is always a gateway. A town with no road receives them at the Town Square. The same seed and the same play SHALL give the same visitors.

#### Scenario: First visitor
- **WHEN** a new town runs through its first morning
- **THEN** a visitor appears at the road's entry and walks to the Town Square

#### Scenario: Deterministic
- **WHEN** two towns with the same seed run the same commands for an in-game day
- **THEN** the same visitors arrive at the same times and buy the same things

### Requirement: Visiting hours
Visitors SHALL arrive only between just after dawn and an hour before dusk. When visiting hours end, every visitor still in town SHALL head back to where they arrived and leave.

#### Scenario: Night
- **WHEN** it is night
- **THEN** no visitor arrives, and none remain in town

### Requirement: How many visitors
No more visitors SHALL be in town at once than the town's "Most visitors at once" setting. Setting it to 0 SHALL stop visitors arriving.

#### Scenario: Cap
- **WHEN** the setting is 3 and 3 visitors are in town
- **THEN** no new visitor arrives until one leaves

#### Scenario: Off
- **WHEN** the setting is 0
- **THEN** no visitors arrive

### Requirement: Visitors shop at staffed stalls
Each visitor SHALL want one or two things from the visitor menu (bread, apple pie, birdhouses, lanterns, flower pots), chosen only from what the town can make. A visitor SHALL buy each wanted item from a stall that has a keeper on duty, sells that item and has it in stock, paying the tourist price: half as much again as the plain price, rounded up. A visitor SHALL buy at most one of each wanted item.

#### Scenario: Buying bread
- **WHEN** a visitor wants bread and a staffed stall holds bread
- **THEN** the visitor walks there and buys one loaf, and the town earns 8 coins (bread's plain price is 5)

#### Scenario: Nothing available
- **WHEN** the town has no bakery unlocked
- **THEN** no visitor wants bread

### Requirement: Visitors rest and leave
After shopping, a visitor SHALL rest a moment by a bench, lamp or decoration near the Town Square, or on the square, then walk back to the gateway they came through and leave. A visitor that can't reach a place SHALL skip it.

#### Scenario: Full visit
- **WHEN** a visitor has bought what they wanted
- **THEN** they rest near the square, walk back to their gateway, and are gone

### Requirement: Visitors show how it went
A leaving visitor SHALL show how their visit went: happy if they bought everything they wanted, content if some, sad if they wanted something and bought nothing. The first sad visitor SHALL bring a tip that names what they wanted.

#### Scenario: Sad visitor
- **WHEN** a visitor wanted bread and no stall had any
- **THEN** they leave looking sad, and the first time this happens a tip says visitors wanted bread

### Requirement: Shuttle stop
From Tourism tier 4, the player SHALL be able to build one shuttle stop. It is a second gateway: visitors arrive there on their own schedule and leave through it.

#### Scenario: Second gateway
- **WHEN** a shuttle stop is built
- **THEN** visitors arrive both at the road's entry and at the shuttle stop

#### Scenario: Only one
- **WHEN** the town already has a shuttle stop and the player places another
- **THEN** it is refused, saying the town already has one

### Requirement: Train station
From Tourism tier 6, the player SHALL be able to build one train station. Every 3 in-game hours during visiting hours, a train SHALL bring a group of 4 visitors there, within the town's visitor limit.

#### Scenario: Train arrives
- **WHEN** a train station stands and 3 in-game hours of visiting time pass
- **THEN** a group of up to 4 visitors arrives at the station

### Requirement: Visitors in the Town panel
The Town panel SHALL show how many visitors came today and how many of them bought something.

#### Scenario: Count
- **WHEN** 5 visitors have come today and 3 bought something
- **THEN** the Town panel reads "Visitors today: 5, 3 served"
