# ui-style Specification

## Purpose

Gives the game's 2D interface one friendly, toy-like visual language: rounded type, roomy spacing, buttons that pop, and gentle motion and sound. All screens, HUD elements and world overlays share it.

## Requirements

### Requirement: Bundled rounded font
All UI text SHALL use the Fredoka font, shipped with the game. The game SHALL NOT fetch fonts from a remote service. If the font can't load, text SHALL fall back to a rounded or plain sans-serif font, and the layout SHALL keep working.

#### Scenario: Font shown offline
- **WHEN** the game is opened with no network connection
- **THEN** the title screen, HUD and panels render their text in Fredoka

#### Scenario: No remote font request
- **WHEN** the game loads
- **THEN** no request is made to a third-party font service

### Requirement: Readable type scale
UI text SHALL use these sizes:
- 13px only for key hints and slot counts
- 14px for small text
- 16px for body text
- 22px for headings
- 28px for titles
- 56px for the logo

No other UI text SHALL be smaller than 14px. World labels anchored to objects SHALL follow the same floor.

#### Scenario: Panel row text
- **WHEN** the Notebook, jobs board, build menu or a Manage panel is open
- **THEN** its row text is at least 14px and its section headings are 22px

#### Scenario: Backpack slot counts
- **WHEN** the backpack shows a slot's key number and item count
- **THEN** those may use 13px, and nothing else on screen is smaller than 14px

### Requirement: Spacing steps
Gaps and padding in the UI SHALL come from a fixed set of steps: 4, 8, 12, 16, 24 and 32px. Items in a panel SHALL be set apart by spacing or grouping, not by dividing lines between every row.

#### Scenario: List without rule lines
- **WHEN** a panel lists goals, jobs or tips
- **THEN** rows are separated by space or by grouped backgrounds, not a dashed line under each row

### Requirement: Warm palette with button roles
Surfaces SHALL use cream paper colours with warm brown text. Buttons SHALL take one of five roles:
- neutral (paper)
- go (green), for confirming or moving forward
- danger (coral), for cancel, remove or demolish
- reward (sun yellow), for coins, gifts and claiming
- info (sky blue), for tabs, guides and toggles that are on

Each coloured role SHALL have a darker lip shade, and its label SHALL meet WCAG AA contrast for large text.

#### Scenario: Confirm and cancel side by side
- **WHEN** a dialog offers a confirm and a cancel button
- **THEN** confirm is green, cancel is coral, and each is readable on its colour

#### Scenario: Claiming a gift
- **WHEN** a goal or level-up offers a gift to claim
- **THEN** the claim button uses the sun-yellow reward role

### Requirement: Button sizes
Buttons SHALL come in three heights: small (36px), normal (44px) and big (56px). Compact controls inside panel rows SHALL use small. Ordinary actions SHALL use normal. Main screen actions, such as starting a new town, SHALL use big. No clickable button SHALL be shorter than 36px.

#### Scenario: Title screen actions
- **WHEN** the title screen is shown
- **THEN** its main actions are big buttons

#### Scenario: Row action
- **WHEN** a goal row offers a Track or Claim action
- **THEN** that action is a small button at least 36px tall

### Requirement: Buttons that pop
Each enabled button SHALL show a solid lip below its face.
- On hover, the button SHALL lift slightly.
- When pressed, it SHALL sink into its lip with a slight squash, then spring back on release.
- Disabled buttons SHALL show no lip, a faded look and no hover or press motion.
- Keyboard focus SHALL show a clear focus ring.

#### Scenario: Pressing a button
- **WHEN** the player presses and holds a button
- **THEN** the face moves down into its lip and the lip shrinks, and on release it springs back

#### Scenario: Disabled button
- **WHEN** a build menu entry can't be afforded
- **THEN** its button looks flat and faded and doesn't move on hover or press

#### Scenario: Keyboard focus
- **WHEN** the player moves focus to a button with Tab
- **THEN** a visible focus ring is shown around it

### Requirement: Bouncy motion
Panels, cards and popups SHALL appear with a short pop-in and a small overshoot, and SHALL leave with a short fade. Numeric counters on the HUD, such as coins, SHALL bump briefly when their value changes. Each motion SHALL finish within 400ms and SHALL NOT block input.

#### Scenario: Opening a panel
- **WHEN** the player opens the Notebook
- **THEN** it pops in, overshooting its size slightly before settling, within 400ms

#### Scenario: Coins change
- **WHEN** goods are sold and the coin balance rises
- **THEN** the coin counter bumps once

### Requirement: Reduced motion
When the operating system asks for reduced motion, the UI SHALL replace pop-ins, overshoot, squash, lift and counter bumps with plain fades or instant changes. Information shown SHALL stay the same.

#### Scenario: Reduced motion preferred
- **GIVEN** the operating system's reduced-motion preference is on
- **WHEN** the player opens a panel, presses a button or earns coins
- **THEN** the panel fades in without overshoot, the button changes colour without moving, and the coin counter updates without bumping

### Requirement: Shared UI primitives
These shared pieces SHALL be used for every screen, HUD element and world overlay:
- buttons
- panels/cards
- tab bars
- chips/badges
- counters
- list rows
- toggles

The same element SHALL look the same wherever it appears. UI components SHALL NOT set colours, sizes or spacing inline.

#### Scenario: Tabs look alike
- **WHEN** the Notebook's Goals/Guide tabs and the Settings tabs are compared
- **THEN** both use the same tab bar look

#### Scenario: World card matches HUD panel
- **WHEN** a business card in the world and the Notebook panel are both on screen
- **THEN** they share the same surface colour, corner radius and text styles, with the world card at a smaller padding step

### Requirement: Layout preserved during restyle
Restyling SHALL keep each screen's existing arrangement, controls and keyboard shortcuts. Panels that grow beyond the screen because of the larger type SHALL scroll inside themselves rather than spill off-screen.

#### Scenario: Tall panel
- **WHEN** the Notebook has more goals than fit on screen at the new type sizes
- **THEN** the panel's content scrolls within the panel and its header stays visible

#### Scenario: Shortcuts unchanged
- **WHEN** the player presses B, J or 1–8 after the restyle
- **THEN** build mode, the jobs board and backpack slots respond exactly as before

### Requirement: UI showcase
Development builds SHALL offer a showcase page at `?ui`. It SHALL show every primitive in every role, size and state: normal, hover, pressed, focused and disabled. It SHALL also show the type scale and the palette. Production builds SHALL NOT include the showcase.

#### Scenario: Opening the showcase
- **WHEN** a developer opens the game with `?ui` in a development build
- **THEN** the showcase page lists every button role and size, the type scale, the palette and each primitive

#### Scenario: Production build
- **WHEN** the game is built for production and opened with `?ui`
- **THEN** the normal title screen is shown and no showcase code is shipped
