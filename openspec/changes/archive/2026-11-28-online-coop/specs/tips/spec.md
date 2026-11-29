# Spec Delta

## ADDED Requirements

### Requirement: Tips follow the local player
A tip whose moment is a player's own action, such as picking up logs or crafting, SHALL fire only when the local player does it, not when another player in the town does. Tips about the town, such as a first hire, SHALL fire for every player who hasn't seen them on their device.

#### Scenario: Friend picks up logs
- **WHEN** a guest picks up logs for the first time and the host never has
- **THEN** the guest sees the logs tip and the host does not

#### Scenario: Town moment
- **WHEN** a resident is hired for the first time while host and guest are in town, and neither device has seen that tip
- **THEN** both see the hiring tip

### Requirement: Co-op tips
The Co-op Guide topic SHALL have tips for these moments:
- opening a room: share the code; friends join from the title screen
- the first guest joining: friends share coins and the Notebook but have their own backpacks
- joining a friend's town as a guest: the host's town saves on the host's device

#### Scenario: First guest
- **WHEN** a guest joins the host's town for the first time on this device
- **THEN** the host sees a tip that coins and the Notebook are shared and backpacks are personal
