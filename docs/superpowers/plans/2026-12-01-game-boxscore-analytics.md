# Game Boxscore Analytics Implementation Plan

> **For agentic workers:** Use the executing-plans skill to implement this plan task by task. Steps use checkbox syntax for tracking.

**Goal:** Add a per-game box-score panel with reliable team and player shooting measures for games whose source includes individual lines.

**Architecture:** Normalize CBI game box scores into the existing static season JSON. Keep the calculations in a small TypeScript domain module and render them in an expandable row within the existing games table. Treat incomplete or unreconciled inputs as unavailable.

**Tech Stack:** Python 3 export pipeline; React, TypeScript, static JSON, existing CSS.

**Spec:** `docs/superpowers/specs/2026-12-01-game-boxscore-analytics-design.md`

## Global Constraints

- Use only observed source values; do not create demo or imputed data.
- Missing rebounds, assists, turnovers, minutes and possession counts remain unavailable.
- The static app must remain usable for competitions without individual box scores.
- Do not add dependencies.
- Do not add or run automated tests in this task; verification was not requested.

## Review Focus

- A scheduled game or game without individual box-score rows must not expose an empty/fabricated panel.
- A player who did not appear must not contribute to team totals.
- A shooting line with makes above attempts or an invalid point sum must not produce percentages.
- A team whose player points do not match the official score must not display derived team totals as complete.
- Percentages with zero attempts must display as unavailable, not infinity or zero.

---

### Task 1: Preserve per-game CBI shooting lines in exported JSON

**Files:**
- Modify: `cbb/export/site_data.py`
- Modify: `web/src/types/data.ts`

**Interfaces:**
- Add an optional `GameBoxscore` to `GameRecord`, with home and away `GameBoxscoreTeam` objects and normalized `GameBoxscorePlayer` lines.
- Each line exposes points, 2P makes/attempts, 3P makes/attempts, FT makes/attempts, and `played: boolean | null`; it omits untrustworthy rebounds, assists and turnovers.

- [x] Normalize CBI lines from the source fields `field_goals_*` (2P), `three_point_field_goals_*`, `free_throws_*`, `points`, and `game_played`.
- [x] Attach a boxscore only when the completed game has both team player lists.
- [x] Keep the existing coverage flag consistent with the attached normalized boxscore.

### Task 2: Add box-score calculations with completeness checks

**Files:**
- Create: `web/src/lib/boxscore.ts`

**Interfaces:**
- Export pure helpers for player shooting rates and team shooting totals.
- Team totals return a reconciliation status against the official score; callers may render totals only when lines are complete and reconciled.

- [x] Calculate 2P%, 3P%, FT%, eFG%, TS%, 3PA/FGA and FTA/FGA.
- [x] Exclude explicit DNP lines from totals and return unavailable for zero-attempt denominators.
- [x] Reject incomplete lines, invalid makes/attempts, non-integer counts, and player point sums that do not match 2P/3P/FT scoring.

### Task 3: Render the expandable game box score

**Files:**
- Create: `web/src/components/GameBoxscore.tsx`
- Modify: `web/src/components/GameTable.tsx`
- Modify: `web/src/styles.css`

**Interfaces:**
- `GameBoxscore` receives one `GameRecord`; `GameTable` controls which game is expanded.
- The panel renders team totals, player lines, a 2/4 Four Factors coverage note, and an explicit data-quality note when totals fail reconciliation.

- [x] Add an accessible per-row disclosure control only for games with box scores.
- [x] Render side-by-side team summaries and player shooting tables, collapsing to one column on narrow screens.
- [x] Identify unavailable Four Factors and possession-based measures in concise copy.

### Task 4: Document the published metric scope and regenerate source data

**Files:**
- Modify: `docs/METRIC_DEFINITIONS.md`
- Regenerate: `web/public/data/**`

- [x] Document formulas, validation, literature references and non-available metrics.
- [x] Run the existing data exporter from the checked-in observed snapshots so the static JSON includes game box scores.
- [x] Review the changed file list and resulting payload shape manually; no automated tests were run. The production build passed (`tsc --noEmit` and Vite).
