# request-board Specification

## Purpose

A physical board in town that asks for crafted items, plus a town charm score that rises as the player decorates. Together they give crafting a purpose beyond selling.

## Requirements

### Requirement: Request board in the world
The request board SHALL be a buildable object in town. Interacting with it SHALL show up to three open requests. Each request asks for a quantity of a crafted item and names a coin reward.

#### Scenario: View requests
- **WHEN** the player presses E at the request board
- **THEN** the open requests are shown with the item, quantity and reward

### Requirement: Fulfilling requests
The player SHALL be able to hand over the requested items at the board to fulfil a request. Fulfilment pays the reward and, after a delay, a new request replaces it.

#### Scenario: Fulfil a request
- **WHEN** the player holds 2 birdhouses and fulfils a request for 2 birdhouses
- **THEN** the birdhouses are removed, the reward coins are added, and a new request appears later

### Requirement: Requests never expire
Requests SHALL have no deadline and no penalty for being left open.

#### Scenario: Ignored request
- **WHEN** a request stays open for many in-game days
- **THEN** it remains open with its full reward
