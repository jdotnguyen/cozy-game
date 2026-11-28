# production-chains Specification

## Purpose
Lets the town turn raw goods into things visitors want, through workplaces that follow a recipe: farms that grow, a bakery that bakes and a workshop that crafts, all supplied and emptied by the town's couriers.

## Requirements

### Requirement: Recipe workplaces
A recipe workplace SHALL turn its recipe's inputs into its outputs over the recipe's time, only while it is worked (staff on duty or a player within reach), only while it holds the inputs, and only while its output store has room. A workplace with more than one recipe SHALL let the player choose which it makes in its Manage panel.

#### Scenario: Bread
- **WHEN** a bakery holds 2 wheat, its baker is on duty and its output has room
- **THEN** after the bread recipe's time it holds 1 more bread and 2 less wheat

#### Scenario: Not worked
- **WHEN** a bakery holds wheat but no one is working it
- **THEN** it makes nothing

#### Scenario: Choosing a recipe
- **WHEN** the player switches a bakery from bread to apple pie
- **THEN** it makes apple pies from then on, and asks for apples and wheat

### Requirement: Fields and orchards grow while tended
A wheat field SHALL grow wheat and an orchard apples, with no inputs, while a farmer works it. The crop SHALL visibly grow toward harvest.

#### Scenario: Wheat harvest
- **WHEN** a farmer works a wheat field for its recipe's time
- **THEN** the field's output holds 3 more wheat

### Requirement: Bakery
The bakery SHALL make bread from wheat. Once the town has Orchards (Nature tier 6), it SHALL also offer apple pie, made from apples and wheat.

#### Scenario: Apple pie locked
- **WHEN** the town hasn't reached Nature tier 6
- **THEN** the bakery offers only bread

### Requirement: Craft workshop
From Culture tier 6, the player SHALL be able to build a craft workshop, worked by up to 2 crafters, which makes lanterns (planks and stone), flower pots (stone and a sapling) and birdhouses (planks).

#### Scenario: Lanterns
- **WHEN** a workshop set to lanterns holds 2 planks and 2 stone and a crafter is on duty
- **THEN** it makes a lantern

### Requirement: Recipe workplaces hire and are supplied like the others
Recipe workplaces SHALL have staff slots, vacancies and demand like other workplaces: a field wants its farmer, and a bakery or workshop wants staff while inputs are available. They SHALL post deliveries for their recipe's inputs, and their outputs SHALL ask to be stored, through the town's delivery queue.

#### Scenario: Wheat to the bakery
- **WHEN** a field has harvested wheat and a staffed bakery needs wheat
- **THEN** a courier carries wheat from the field to the bakery

#### Scenario: Bread to storage
- **WHEN** a bakery's output holds 10 bread
- **THEN** a courier is asked to take the bread to storage or to a stall that sells it
