# Spec Delta

## MODIFIED Requirements

### Requirement: Town settings belong to the town
This town settings SHALL be stored in the town's save, travel with an exported save, and change the game only through simulation commands. The courier fallback delay SHALL range from 10 to 120 seconds, with a default of 30. Morning rebalancing SHALL default to on. Most visitors at once SHALL range from 0 to 20, with a default of 8. The auto-sell keep level SHALL range from 10 to 99, with a default of 40, and SHALL be shown only once the town has Auto-sell surplus.

#### Scenario: Exported town keeps its settings
- **WHEN** a town with rebalancing turned off is exported and imported
- **THEN** the imported town still has rebalancing off

#### Scenario: Out of range
- **WHEN** a command sets the courier fallback delay to 5 seconds
- **THEN** it is rejected, and the setting is unchanged

#### Scenario: Visitors off
- **WHEN** the player sets Most visitors at once to 0
- **THEN** no visitors arrive in that town

#### Scenario: Keep level hidden
- **WHEN** the town hasn't reached Commerce tier 4
- **THEN** the This town tab doesn't show the auto-sell keep level
