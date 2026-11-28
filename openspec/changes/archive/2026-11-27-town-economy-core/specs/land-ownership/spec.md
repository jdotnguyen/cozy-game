# Spec Delta

## MODIFIED Requirements

### Requirement: Everything-unlocked option
The setup screen SHALL offer a "Start with everything unlocked" option. With it, all land is owned from the start, and every building is in the build menu.

#### Scenario: Sandbox start
- **WHEN** a town is created with the option enabled
- **THEN** every area is owned and no land purchases are offered

#### Scenario: Sandbox build menu and jobs
- **WHEN** a town is created with the option enabled
- **THEN** every building, including the workplaces and the townhouse, is unlocked in the build menu, and any resident can be assigned to any workplace
