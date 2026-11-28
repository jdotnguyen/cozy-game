# tips Specification

## Purpose
Explains the game a moment at a time: a short tip the first time something happens, one welcome card to start, and a Guide where every tip already seen can be read again.

## Requirements

### Requirement: First-time tips
The first time a tip's moment happens on this device, a small card SHALL show its one-line text (about 12 words at most) with a "Got it" button and a "More" toggle that reveals 1–2 further lines. It SHALL NOT pause the game. Each tip SHALL show at most once per device, and only one tip card SHALL show at a time; others wait their turn.

#### Scenario: First hire
- **WHEN** a resident takes a job for the first time on this device
- **THEN** a tip card explains in one line that residents take jobs where work piles up, and "More" mentions the J jobs board

#### Scenario: Never twice
- **WHEN** the player has pressed "Got it" on that tip and another resident is hired, in this town or another
- **THEN** no tip card shows

### Requirement: Tips cover the first session
Tips SHALL exist at least for these moments:
- the first goal
- facing a tree
- the first logs, sale, blueprint and hire
- first opening build mode, Manage and the jobs board
- the first delivery waiting for a courier
- the first tier reached and the first level-up
- the first land purchase that becomes affordable
- the first tracked goal

#### Scenario: Build mode
- **WHEN** the player opens build mode for the first time
- **THEN** a tip says how to place, rotate and close

### Requirement: One welcome card
A newly created town SHALL open with a single welcome card that names the first Notebook goal and offers to track it. It SHALL not appear again for that town once dismissed, and SHALL be skipped when tips are turned off.

#### Scenario: Track from the welcome card
- **WHEN** the player presses Track on the welcome card
- **THEN** the card closes and the first goal is tracked

### Requirement: Guide tab
The Notebook SHALL have a Guide tab listing every tip seen on this device, grouped by topic:
- Getting started
- Workers & jobs
- Businesses
- Visitors
- Building
- Co-op

Tips not yet seen SHALL be hidden, and topics with none seen SHALL not show.

#### Scenario: Read again
- **WHEN** the player has seen the build-mode tip and opens the Guide
- **THEN** it appears under Building with its full text

### Requirement: Tips are a device setting
Seen tips SHALL be stored on this device, not in the town save. With Show tips off, no tip cards or welcome cards SHALL appear, but tips whose moment happens SHALL still be added to the Guide.

#### Scenario: Tips off
- **WHEN** Show tips is off and the player opens build mode for the first time
- **THEN** no tip card appears, and the build-mode tip is listed in the Guide
