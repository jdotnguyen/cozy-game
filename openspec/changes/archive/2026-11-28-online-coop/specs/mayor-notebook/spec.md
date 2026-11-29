# Spec Delta

## ADDED Requirements

### Requirement: Guests hide the Notebook for themselves
On a guest's screen, showing or hiding the Notebook SHALL affect only that screen. It SHALL NOT change the town's Notebook visibility setting. A guest's Notebook SHALL start as the town's setting says.

#### Scenario: Guest hides it
- **WHEN** a guest presses N to hide the Notebook while the host's Notebook is open
- **THEN** the guest's Notebook hides, the host's stays open, and the town's setting is unchanged
