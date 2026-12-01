---
name: Atlas do Basquete
description: Caderno de scouting de basquete brasileiro baseado em registros publicados.
colors:
  primary: "#F07164"
  secondary: "#42C6B2"
  neutral-bg: "#0B121A"
  neutral-surface: "#14212F"
  neutral-surface-raised: "#192A3A"
  neutral-surface-inset: "#101A25"
  neutral-ink: "#F1F2EE"
  neutral-ink-soft: "#C1C9CC"
  neutral-ink-muted: "#9CA9B0"
  neutral-ink-dim: "#7D8B94"
  neutral-line: "#344653"
  neutral-line-soft: "#263744"
  focus: "#42C6B2"
typography:
  display:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "56px"
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "18px"
    fontWeight: 600
  body:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "11px"
    fontWeight: 500
rounded:
  tag: "4px"
  compact: "9px"
  control: "7px"
  panel: "13px"
components:
  navigation-tab:
    backgroundColor: "transparent"
    textColor: "{colors.neutral-ink-muted}"
    rounded: "0px"
    padding: "0 19px"
    height: "48px"
  context-select:
    backgroundColor: "{colors.neutral-surface}"
    textColor: "{colors.neutral-ink}"
    rounded: "{rounded.control}"
    padding: "0 34px 0 12px"
    height: "40px"
  quiet-action:
    backgroundColor: "transparent"
    textColor: "{colors.secondary}"
    rounded: "0px"
    padding: "0 2px"
    height: "34px"
  data-panel:
    backgroundColor: "{colors.neutral-surface}"
    textColor: "{colors.neutral-ink}"
    rounded: "{rounded.panel}"
    padding: "21px 24px"
  coverage-chip:
    backgroundColor: "{colors.neutral-surface-inset}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.tag}"
    padding: "2px 6px"
---

# Design System: Atlas do Basquete

## Overview

**Creative North Star: "Caderno esportivo de temporada"**

The interface behaves like a working scout's notebook: calm enough to read during preparation, dense enough to compare a team and its opponents, and strict about the boundary between a recorded fact and a missing one. Graphite and deep navy hold the page; coral identifies the team in focus, while turquoise marks comparison, coverage, and interaction.

Typography stays precise and legible. Thin rules, compact tables, tabular numerals, and restrained tonal surfaces organize the evidence. The navigation remains a short horizontal row so the user can move between the season portrait, teams, shots, athletes, and games without losing the selected context.

**Key Characteristics:**
- Dark, matte surfaces with fine separators and no decorative shadow.
- One persistent analysis context across five horizontal sections.
- Sample size, source coverage, and unavailable data stay close to the records they qualify.

## Colors

The graphite ground and deep blue panels make long tables comfortable to scan; warm ink carries the main reading load. Coral and turquoise have distinct jobs and should not trade places.

### Primary
- **Coral focus**: Marks the team being studied, the active navigation rule, and time-sensitive or error states.

### Secondary
- **Court turquoise**: Marks confirmed comparison, verified coverage, links, and keyboard focus.

### Neutral
- **Graphite ground**: The page canvas and sticky navigation surface.
- **Navy surface**: The main panel and control fill.
- **Raised navy**: A subtle alternate fill for selected or emphasized rows.
- **Inset navy**: Search fields, evidence panels, and recessed work areas.
- **Warm ink**: Primary copy, headings, and the most important values.
- **Soft ink**: Secondary names and supporting copy.
- **Muted ink**: Labels, captions, dates, and supporting values.
- **Dim ink**: Quiet separators in text and empty states.
- **Slate line**: Form outlines and compact internal rules.
- **Soft slate line**: Panel boundaries and larger section divisions.

**The Two-Accent Rule.** Coral identifies the selected team. Turquoise identifies comparison, confirmed coverage, or an actionable link. Keep those meanings stable.

## Typography

**Display Font:** IBM Plex Sans (with sans-serif fallback)
**Body Font:** IBM Plex Sans (with sans-serif fallback)
**Label/Mono Font:** IBM Plex Sans; tabular numerals are enabled for data.

**Character:** The locally bundled typeface has a clear, practical voice and stays consistent from page titles to compact table labels. Numerals align for quick score and sample comparisons.

### Hierarchy
- **Display** (500, 56px, 1.05): The selected team's win-loss record.
- **Headline** (600, 26px, 1.2): Main section heading; scales down on narrow screens.
- **Title** (600, 18px): Subsection heading and evidence-panel heading.
- **Body** (400, 15px, 1.5): Base interface copy; supporting paragraphs are held near 65–78ch.
- **Label** (500, 11px): Control labels, sample qualifiers, and dense table metadata.

## Layout

The content column stops at 1400px and centers in the viewport. The header and five-tab navigation stay together at the top. Competition, season, focus team, and optional comparison share one control row on wide screens and become a two-column grid below 980px. The season portrait places the campaign beside its evidence panel, then stacks them below 700px. Tables scroll within their own region; the page itself does not scroll sideways.

The navigation keeps its horizontal order and scrolls inside its own region on small screens. It supports Left/Right arrows and Home/End, with one active section at a time. Wide outer gutters step down from 28px to 18px and then 14px as the viewport narrows.

## Elevation & Depth

The system is flat at rest and uses no box shadows. Depth comes from three navy surface values, a recessed fill, and 1px slate separators. Focus uses a visible turquoise outline offset from the control. Motion is limited to the evidence disclosure, short tab-color transitions, and loading skeletons; reduced-motion preferences shorten all animation and transition durations.

**The Flat Evidence Rule.** Never use a shadow to make data appear more important. Use surface tone, spacing, and a rule instead.

## Shapes

Large work panels use softly rounded corners (13px), table frames use compact corners (9px), and controls use a tighter radius (7px). Small coverage tags stay nearly square (4px). Borders are 1px and low contrast; do not add a second shadow layer.

## Components

### Buttons
- **Shape:** Quiet, square-cornered actions (0px); compact team-selection controls use a 5px radius.
- **Primary:** The interface has no large filled call-to-action. Quiet actions use turquoise text on a transparent background with at least a 34px target height.
- **Hover / Focus:** Hover moves copy toward warm ink; keyboard focus uses a 2px turquoise outline with a 3px offset.
- **Secondary / Ghost / Tertiary:** Team selection is outlined; the selected team uses coral text and border.

### Chips
- **Style:** Coverage tags use the inset navy fill, a 1px slate outline, small text, and a 4px radius.
- **State:** Turquoise marks a record present in a game report. Muted slate says the record was not present or was not confirmed. Unknown stays unmarked.

### Cards / Containers
- **Corner Style:** Soft 13px corners for the main work panels; compact 9px corners for table frames.
- **Background:** Campaign panels use navy; evidence panels and analysis areas use the darker inset surface.
- **Shadow Strategy:** No shadow; tonal layering and fine boundaries provide the separation.
- **Border:** One 1px soft slate boundary per panel.
- **Internal Padding:** Main panels use approximately 21–24px, reducing to 16–17px on phones.

### Inputs / Fields
- **Style:** Selects use a navy fill, 1px slate stroke, 7px radius, and 40px minimum height. Search fields use the inset fill.
- **Focus:** Turquoise border for search; a 2px outline with 3px offset for keyboard focus.
- **Error / Disabled:** Keep the recovery action explicit. Unavailable data uses an em dash or a stated empty condition, never a fabricated zero.

### Navigation
- **Style:** Five compact horizontal tabs directly under the brand header, 13px labels, and a 3px coral rule under the active section.
- **Default / Hover / Active:** Muted ink at rest, warm ink on hover, and warm ink plus coral icon/rule when active.
- **Keyboard / Mobile:** Left/Right arrows and Home/End change the selected tab. On narrow screens the row scrolls horizontally without introducing page-level overflow.

### Evidence panel
The evidence panel summarizes the available sample, lets the scout expand its source and coverage details in place, and preserves the selected team and tab. Its key sample uses warm ink; turquoise is reserved for the coverage cue and action.

### Scouting tables
Tables align numeric values with tabular numerals, use thin row separators, and scroll inside a labeled region on narrow screens. A coral team name identifies the focus team; turquoise is reserved for positive comparison values and confirmed coverage.

## Do's and Don'ts

### Do:
- **Do** keep sample size and source coverage beside the records they qualify.
- **Do** use the coral focus color only for the team in focus and its active navigation state.
- **Do** use turquoise for comparison, confirmed data, links, and keyboard focus.
- **Do** keep tab order and analysis context stable between sections.
- **Do** show unknown or unverified statistics as unavailable, with a short explanation where the source has a known limitation.

### Don't:
- **Don't** style a partial CBI sample as a complete season total.
- **Don't** convert missing or untrusted values into zeroes.
- **Don't** introduce shadows, gradient text, or decorative texture to separate evidence.
- **Don't** let wide tables force horizontal scrolling on the whole page.
