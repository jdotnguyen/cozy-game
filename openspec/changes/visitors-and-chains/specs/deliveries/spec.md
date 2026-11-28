# Spec Delta

## ADDED Requirements

### Requirement: Recipe workplaces post deliveries
A staffed recipe workplace SHALL post deliveries for its chosen recipe's inputs, keeping up to 20 of each on hand. Its outputs SHALL ask to be stored once it holds 10 of an item. Goods in a recipe workplace's output SHALL be available to couriers like any other workplace output.

#### Scenario: Bakery wants wheat
- **WHEN** a bakery with a baker holds 4 wheat and the town stores wheat
- **THEN** deliveries are posted to bring the bakery up to 20 wheat

#### Scenario: Switching recipe
- **WHEN** a workshop switches from lanterns to flower pots
- **THEN** it stops asking for planks and asks for stone and saplings
