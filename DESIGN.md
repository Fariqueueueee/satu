# DESIGN.md: UNO MEJA

Reading this as: real-time multiplayer card game web app for friends playing together online, in a Neo-Brutalist Tactile Arcade Tabletop style, dial ENERGY 3 / RHYTHM 3 / MOTION 3.

## 1. Brand & Identity

- **Product Name:** UNO MEJA
- **Wordmark:** Typographic wordmark `UNO MEJA` inside a hard-edged badge block. No assumed custom mascot or unconfirmed logo asset (R-23).
- **Personality:** Energetic, tactile arcade tabletop. Cards look like real physical UNO playing cards framed in crisp white stock, played onto a deep emerald felt table stadium.
- **Identity Motif:** Thick `3px` ink borders with `4px 4px 0` solid offset shadows, white-bordered UNO cards with `-22deg` tilted inner ovals and geometric corner suit pips (`●` Merah, `◆` Biru, `▲` Hijau, `■` Kuning, `✦` Liar), plus an Acid Volt turn spotlight.

## 2. Dials

- **Dial:** `ENERGY 3 / RHYTHM 3 / MOTION 3`
- **ENERGY 3:** High-contrast brutalist borders, vibrant framed UNO card stock, deep emerald felt table stadium, and Acid Volt focal actions.
- **RHYTHM 3:** Distinct compositions across screens: hero with 3-card fanned showcase beside live public table directory, compact waiting lobby, and full-width emerald felt stadium above an arched fanned card hand.
- **MOTION 3:** Smooth, calm Web Animations API flying cards (540ms-620ms hand-to-discard throw, opponent-to-discard play, deck-to-hand draw, staggered deal burst), layered discard rotation, smooth 180deg Reverse orbit flip, and finite 1350ms kinetic action splashes. No fast jitter or endless loops, and all motion respects `prefers-reduced-motion`.

## 3. Color Palette (WCAG AA Verified)

Core palette: warm tabletop paper / deep charcoal neutral + emerald felt stadium + 1 deliberate accent (Acid Volt `#D9FF00`). Semantic UNO card colors apply only to cards and color-choice controls, always paired with geometric suit shapes and Indonesian labels.

### Light Theme (Default)
- `--bg: #EFEAD8` (warm tabletop paper)
- `--surface: #FFFFFF` (crisp panel surface)
- `--surface-alt: #E3DCC8` (secondary inset surface)
- `--felt: #114B3A` with `#FFFFFF` (10.04:1) and `#D4EFE4` muted text (8.26:1)
- `--ink: #121210` (15.57:1 on `--bg`, 18.75:1 on `--surface`)
- `--muted: #4A4740` (>7.5:1 on `--bg` and `--surface`)
- `--border: #121210` (3px solid brutalist boundary)
- `--accent: #D9FF00` with `--accent-ink: #121210` (16.30:1)

### Dark Theme (Toggleable)
- `--bg: #121312` (deep charcoal arcade mat)
- `--surface: #1E201E` (elevated dark panel)
- `--surface-alt: #2A2C29` (secondary inset surface)
- `--felt: #0C2920` with `#F5F2EB` (13.88:1) and `#C7C3B8` muted text
- `--ink: #F5F2EB` (>15:1 on `--bg`, >14:1 on `--surface`)
- `--muted: #C7C3B8` (>9:1 on `--bg` and `--surface`)
- `--border: #F5F2EB` (2.5px solid brutalist boundary)
- `--accent: #D9FF00` with `--accent-ink: #121210` (16.30:1)

### UNO Semantic Card Colors (Inside White Card Stock Frame)
- Merah (`red`): `#D41920` with `#FFFFFF` text (5.30:1) and suit `●`
- Biru (`blue`): `#0A58CA` with `#FFFFFF` text (6.44:1) and suit `◆`
- Hijau (`green`): `#15803D` with `#FFFFFF` text (5.02:1) and suit `▲`
- Kuning (`yellow`): `#F6B800` with `#121210` text (10.52:1) and suit `■`
- Liar (`wild`): `#141413` with `#FFFFFF` text (18.4:1), 4-color SVG oval wheel, and suit `✦`

## 4. Typography

- **UI & Display:** `'Avenir Next', 'Segoe UI', 'Helvetica Neue', system-ui, sans-serif` with heavy (`800`/`900`) weights for card numerals and arcade callouts. Zero render-blocking third-party font loads (R-40).
- **Room Codes & Counters:** `'SF Mono', 'Menlo', 'Consolas', ui-monospace, monospace` used strictly for 6-character room codes, card counts, and numeric scores.

## 5. One-Line Design Reasons (R-31)

- **Why round casino felt table with cards on the near rim:** A circular emerald felt table with wooden rim seats players around the arc in real clockwise order, places the player's cards directly on the near table edge for easy mobile thumb tapping, and keeps auxiliary controls cleanly in the top bar.
- **Why oversized circular UNO slam button:** When 1 or 2 cards remain, the UNO button expands to a 102px-112px Acid Volt casino chip right above the thumb zone so players can press it fast in a race without dizzying flashes.
- **Why calm 540ms-620ms card flight choreography:** Deliberate, smooth trajectories communicate every play and draw clearly without rushing the eye or causing motion fatigue.
