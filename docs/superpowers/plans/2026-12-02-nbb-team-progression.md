# NBB Team Progression Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add team crests, a full NBB standings table, and a five-game projected rank trajectory table and chart to Atlas.

**Architecture:** Extend the existing Chronos-2 forecast package far enough to cover each team's next five scheduled games. In the frontend, estimate each forecasted game's win chance from the existing P10/P50/P90 score quantiles, calculate projected standings checkpoints, and render them as a current-rank table plus a responsive SVG line chart. Store crest assets locally and map them by stable team ID.

**Tech Stack:** Python forecast exporter, React/TypeScript, inline SVG, local image assets, existing GitHub Pages workflow.

**Spec:** `docs/superpowers/specs/2026-12-02-nbb-team-progression-design.md`

## Global Constraints

- The NBB standings table remains ordered by the observed current classification.
- The trajectory checkpoints are the current position and the next five scheduled games per team.
- Step counts are relative to each team's own upcoming games, not shared league rounds.
- Rank 1 appears at the top of the chart's vertical axis.
- Missing forecasts or schedule coverage remain explicitly partial; do not fabricate outcomes.
- Team crests are local files keyed by team ID, with an accessible abbreviation fallback.
- Keep the existing observed record, 34-game projection, accuracy panel, and 14-day matchup list.
- Do not add or run tests unless the user asks to test or verify the implementation.

## Review Focus

- Unequal schedule dates: five checkpoints must count each team's chronological fixtures independently.
- Forecast package created before this change: old packages must still load and produce an explicitly partial trajectory.
- Missing team forecast/crest: position coverage must stop or be marked partial, and the crest fallback must identify the team.
- Quantile ties: approximate game probabilities must split ties evenly rather than create deterministic wins.
- Mobile viewport: table must remain scrollable and chart must preserve readable axes and team labels.

---

### Task 1: Extend the Chronos forecast horizon to the fifth upcoming game

**Files:**
- Modify: `cbb/analysis/nbb_game_forecasts.py`
- Modify: `.github/workflows/daily_sync.yml`

**Interfaces:**
- Produces the existing `docs/data/forecasts/nbb.json` format with `games` covering enough future fixtures for five forecast opportunities per scheduled team.
- Keeps `forecast_window_days` as the actual calendar span of that generated package.

- [x] Replace the fixed 14-day export cutoff with the latest date among the fifth upcoming scheduled fixture for each team; if a team has fewer than five scheduled fixtures, use its last available scheduled fixture.
- [x] Keep all eligible games through that cutoff in chronological order so Chronos steps align with each team's own fixture sequence.
- [x] Make workflow pushes that change the app or forecast code regenerate the forecast package, so the published app does not depend on an old 14-day package until the next midnight schedule.
- [x] Review forecast-package fallback behavior: if Chronos generation fails, the deploy may retain the previous package and the frontend must identify incomplete coverage.

### Task 2: Calculate five-step projected standings

**Files:**
- Modify: `web/src/lib/analytics.ts`
- Modify: `web/src/types/data.ts`

**Interfaces:**
- Add `TeamRankProgression` with `team`, `currentRank`, `positions: Array<number | null>`, and `coveredGames`.
- Add `getTeamRankProgression(dataset: SeasonDataset, forecast: NbbForecastDataset | undefined, horizon?: number): TeamRankProgression[]`.

- [x] For each team, sort its scheduled games by date, scheduled time, and stable game ID; use the matching forecast package record for each fixture.
- [x] Approximate home and away score distributions from the published P10/P50/P90 quantiles using the same piecewise interpolation as the exporter; calculate win probability under independent marginals and count ties as half a win.
- [x] At each of the next five team-game checkpoints, rank teams by projected win percentage from observed wins plus expected wins; use projected point differential and existing name order as tie-breakers.
- [x] Preserve current ranks at checkpoint zero; return `null` after forecast coverage ends and record the number of covered fixtures so the UI can label partial trajectories.
- [x] Keep existing `getTeamExpectations` behavior and 34-game projection intact.

### Task 3: Add local club crests

**Files:**
- Create: `web/public/team-logos/nbb/<team-id>.<format>` for each available NBB team.
- Create: `web/src/lib/nbbTeamLogos.ts`
- Create: `web/src/components/TeamCrest.tsx`
- Modify: `web/src/types/data.ts` only if a display-only logo field proves necessary; prefer the separate map.

**Interfaces:**
- `getNbbTeamBrand(team: TeamRecord): { logoUrl?: string; abbreviation: string }`.

- [x] Source and save each accessible current NBB team crest from the LNB team page as a local asset, keeping files associated with the exact `nbb-...` team ID from the season dataset.
- [x] Document the crest source and any unavailable/mismatched logos in a brief asset README.
- [x] Add stable abbreviation fallbacks and accessible alt text so missing or failed images remain recognizable. São José uses the official crest asset found in the team's LNB profile because the URL on the general team list returns 404.

### Task 4: Render the classification table and trajectory chart

**Files:**
- Create: `web/src/components/StandingsProgressionChart.tsx`
- Modify: `web/src/views/PredictionsView.tsx`
- Modify: `web/src/styles.css`

**Interfaces:**
- `StandingsProgressionChart({ rows, selectedTeamId }: { rows: TeamRankProgression[]; selectedTeamId: string }): JSX.Element`.
- `PredictionsView` continues to receive the existing `dataset`, `teamId`, and `nbbForecast` props.

- [x] Keep table rows in current standings order and add local team crests, current position, and `+1` through `+5` projected positions with movement indicators.
- [x] Add the SVG trajectory chart with checkpoints `Atual`, `+1`, `+2`, `+3`, `+4`, `+5`; invert the rank axis so first place is at the top and highlight the selected team.
- [x] Include an accessible chart name and a compact legend/team identification using the same local crests; retain the table as the exact data alternative to the chart.
- [x] Label model name, forecast refresh time, and per-team coverage; clearly identify when fewer than five future forecasts are available.
- [x] Add responsive styles for narrow screens without hiding the current standings table or chart axes.

### Task 5: Prepare publication

**Files:**
- Review all files above and the generated site package.

- [ ] Inspect the final diff and generated forecast coverage without adding or running tests.
- [ ] Build the static site through the existing publication workflow after the feature is approved for publishing.
- [ ] Confirm the NBB table shows the teams present in the selected season dataset and that the graph is labeled as a projection, not an official standings result.
