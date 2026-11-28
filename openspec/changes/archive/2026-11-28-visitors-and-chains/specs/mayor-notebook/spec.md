# Spec Delta

## ADDED Requirements

### Requirement: Bakery and visitor goals
The Notebook SHALL include "Bake 10 bread" (for Industry) and "Welcome 10 visitors" (for Tourism), after "Have 4 residents working". Tracking "Bake 10 bread" SHALL point at a bakery, or at the Build button while there is none. Tracking "Welcome 10 visitors" SHALL point at the Town Square.

#### Scenario: Bread goal
- **WHEN** the town's bakeries have made 10 bread
- **THEN** "Bake 10 bread" is complete

#### Scenario: Visitors goal
- **WHEN** the tenth visitor arrives
- **THEN** "Welcome 10 visitors" is complete
