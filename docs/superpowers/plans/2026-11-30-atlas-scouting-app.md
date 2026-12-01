# Atlas Scouting App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild Atlas as a reliable, responsive scouting app for coaches and scouts, powered only by observed NBB/LNB and CBI records.

**Architecture:** Python keeps collecting and validating official source snapshots, then exports a small manifest and competition-season JSON files for the browser. A React + TypeScript + Vite SPA loads only the selected season and loads shot details when that area is opened; GitHub Actions builds and publishes the static app.

**Tech Stack:** Python 3.10+, React, TypeScript, Vite, JSON, GitHub Pages Actions.

**Spec:** `docs/superpowers/specs/2026-11-30-atlas-scouting-product-design.md`

**Product record:** `PRODUCT.md`, captured from the user's approved product and architecture answers.

## Global Constraints

- “A opção inicial é a temporada mais recente com partidas finalizadas disponíveis; o produto informa quando ainda não há jogos.”
- “Mostrar valores desconhecidos como indisponíveis; nunca completar lacunas com zero, médias genéricas ou dados ilustrativos.”
- “Todo indicador mostra unidade, período, jogos/tentativas conhecidos e origem quando aplicável.”
- “A aplicação mantém as áreas principais em uma navegação horizontal compacta e persistente.”
- “A primeira tela carrega manifesto e uma temporada por vez.”
- “A aplicação pública permanece estática, gratuita e compatível com GitHub Pages.”
- “O padrão de navegação é a única referência visual externa”; use identidade própria grafite/azul-escura, coral e turquesa.
- Do not put `fallback_data.py`, demo payloads, forecasts, Markov output, or unsupported four-factor metrics in production pages or exports.
- Keep the most recent valid source snapshot if an upstream sync fails. Do not change repository Pages settings or publish externally as part of local implementation.

## Review Focus

- One missing or unreadable source snapshot: a valid snapshot from the other source remains exportable, and a failed sync does not erase prior data.
- A competition-season with zero completed games: the UI shows a useful empty state and never fabricates a row or metric.
- Partial box scores or no shot coordinates: unknown metrics remain unavailable and the interface explains the source coverage.
- Competition, season, team, and athlete names containing accents, spaces, punctuation, or long text: selection, safe paths, and layout remain usable.
- Narrow screens and keyboard-only navigation: tabs remain reachable and active; the page itself has no horizontal overflow.

---

## File Structure

- Create `cbb/export/site_data.py` — read observed snapshots, normalize source records, partition data, and write the static data contract.
- Modify `cbb/export/html_dashboard.py` — mark the old demonstration renderer as legacy-only; production CLI, workflow, and Pages no longer call it.
- Remove `cbb/server.py` — the FastAPI endpoints currently expose demonstration payloads and are not part of the static architecture.
- Modify `cbb/cli.py` — make `export` and `sync` use the observed data exporter; remove public demo server wiring.
- Modify `pyproject.toml` — remove runtime dependencies used only by the retired demo API if no remaining module requires them.
- Modify `.gitignore` — exclude generated frontend data and build output while keeping observed source snapshots tracked.
- Create `web/package.json`, `web/tsconfig.json`, and `web/vite.config.ts` — define a self-contained frontend build with the Pages base path derived from `GITHUB_REPOSITORY` in Actions and `/` locally.
- Create `web/src/types/data.ts` — define `Manifest`, `SeasonDataset`, `GameRecord`, `TeamRecord`, `AthleteRecord`, and `ShotRecord` matching Python JSON output.
- Create `web/src/lib/data.ts` — implement `fetchManifest(): Promise<Manifest>`, `fetchSeason(file: string): Promise<SeasonDataset>`, and `fetchShots(file: string): Promise<SeasonShots>`.
- Create `web/src/App.tsx`, `web/src/components/*`, `web/src/views/*`, and `web/src/styles.css` — implement persistent competition/season/team controls, the five navigation areas, responsive views, and the Atlas visual identity.
- Generate `web/public/data/manifest.json`, season JSON, and one lazy shot JSON per competition-season from the snapshots; keep `nbb_observed.json` and `cbi_observed.json` as collector inputs, not browser entry points.
- Modify `.github/workflows/daily_sync.yml` — sync source data, build the SPA, and deploy `web/dist` as a Pages artifact.
- Modify `README.md`; remove generated demo outputs and obsolete generated HTML from the publication path (`index.html`, `docs/index.html`, and demo JSON exports).

## Tasks

### Task 1: Export Observed Data as a Versioned Static Contract

**Files:**
- Create: `cbb/export/site_data.py`
- Modify: `cbb/cli.py`
- Modify: `pyproject.toml`
- Generate: `web/public/data/manifest.json`, `web/public/data/seasons/<competition>/<season>.json`, `web/public/data/shots/<competition>/<season>.json`

**Interfaces:**
- Produces `manifest.json`: `{schema_version: 1, generated_at: string, competitions: [{id, name, source, seasons: [{id, label, updated_at, games_count, coverage, file, shots_file?}]}]}`.
- Produces each season file as `{competition_id, competition_name, season_id, updated_at, coverage, teams: TeamRecord[], games: GameRecord[], athletes: AthleteRecord[]}`.
- `coverage` is `{games: number, completed_games: number, games_with_period_scores: number|null, games_with_individual_boxscores: number|null, games_with_shots: number|null, athlete_records: number|null, checked_reports: number|null}`; `null` means the source does not publish that count.
- `TeamRecord` is `{id: string, name: string}`; team IDs use CBI source IDs where present and stable normalized name IDs for LNB records.
- `GameRecord` is `{id, date, home_team_id, home_team, away_team_id, away_team, home_score: number|null, away_score: number|null, source_url, status: 'final'|'scheduled'|'unknown', coverage: {period_scores: boolean|null, individual_boxscore: boolean|null, shots: boolean|null}}`; `null` means the source does not provide that coverage type.
- `SeasonShots` is `{competition_id, season_id, games: Record<game_id, ShotRecord[]>}` and is fetched once when the shot area opens.
- `AthleteRecord` is `{id, name, team_id, team, source_url?, games: number|null, stat_scope: 'season_average'|'observed_total', stats: Partial<Record<MetricId, number>>}`. NBB season stats retain their published per-game values; CBI boxscore counting stats aggregate only covered boxscore appearances. Missing metrics are omitted.
- `MetricId` matches exported records: `minutes_per_game`, `points_per_game`, `two_made_per_game`, `two_attempted_per_game`, `three_made_per_game`, `three_attempted_per_game`, `free_throws_made_per_game`, `free_throws_attempted_per_game`, `points_total`, `rebounds_total`, `assists_total`, `turnovers_total`, `two_made_total`, `two_attempted_total`, `three_made_total`, `three_attempted_total`, `free_throws_made_total`, or `free_throws_attempted_total`.
- `ShotRecord` preserves observed fields as `{team_index: 0|1, player_id, period, points: 2|3, made: boolean, x: number|null, y: number|null}`. The frontend owns a matching TypeScript type.
- Produces `export_site_data(output_dir: Path) -> dict` and `build_site_data(nbb: dict|None, cbi: dict|None) -> dict` so CLI and frontend share one stable contract.

- [x] **Step 1: Normalize source records into the shared contract**

  Normalize NBB/LNB games from `nbb_observed.json` and CBI games from `cbi_observed.json`; use the explicit NBB season and group CBI tournament games by calendar year of the game date because the source does not provide a season field. Include source URLs and explicit coverage. Write files atomically and never import `fallback_data.py` or demo analytics.

- [x] **Step 2: Partition by season and defer shot coordinates**

  Write a light manifest, one season JSON per competition-season, and one separate shot file per competition-season. The browser can fetch all shot detail for the selected team with one request on demand. Read each source snapshot independently so a failed/missing source does not block the other valid source.

- [x] **Step 3: Route `cbb export` and `cbb sync` through the new exporter**

  Stop generating HTML, demo JSON exports, and the payload marked `demonstration` from the product CLI. Preserve valid snapshots when an upstream refresh fails. Remove FastAPI demo routes and their CLI/dependency wiring if no other live code consumes them; retain the old generator only for its legacy test fixtures.

### Task 2: Create the SPA Shell, Data Loader, and Persistent Navigation

**Files:**
- Create: `web/package.json`, `web/tsconfig.json`, `web/vite.config.ts`, `web/index.html`
- Create: `web/src/main.tsx`, `web/src/App.tsx`, `web/src/types/data.ts`, `web/src/lib/data.ts`, `web/src/styles.css`
- Create: `web/src/components/AppHeader.tsx`, `web/src/components/CompetitionControls.tsx`, `web/src/components/SectionNav.tsx`, `web/src/components/StatusMessage.tsx`

**Interfaces:**
- `Section = 'resumo' | 'equipes' | 'arremessos' | 'atletas' | 'jogos'`.
- `App` owns selected competition, season, primary team, comparison team, and section; changing section preserves all selections.
- Data loader signatures and JSON interfaces are the ones defined in Task 1; fetch URLs resolve relative to Vite `base` so local preview and GitHub Pages work.

- [x] **Step 1: Scaffold React, TypeScript, and Vite**

  In Actions, derive the production base path from the repository name in `GITHUB_REPOSITORY` (currently `Atlas-Basquete`); use `/` locally. Do not use the inspiration project's slug or assets.

- [x] **Step 2: Define frontend data types and lazy fetch functions**

  Type the manifest, season and shot records from Task 1. Check HTTP status and JSON parse failures and return actionable UI errors rather than empty fake records.

- [x] **Step 3: Implement controls and persistent five-area navigation**

  Provide Resumo, Equipes, Arremessos, Atletas, and Jogos tabs with selected underline, focus styles, keyboard activation, and contained horizontal scrolling on narrow screens. Keep competition, season, and team selection above the active panel.

- [x] **Step 4: Implement loading, error, stale-data, and no-games states**

  Show the selected source's update time and coverage; clearly distinguish an empty season from a failed load and expose retry without inventing data.

### Task 3: Implement Scouting Views and Source-Aware Analysis

**Files:**
- Create: `web/src/views/SummaryView.tsx`, `web/src/views/TeamsView.tsx`, `web/src/views/ShotsView.tsx`, `web/src/views/AthletesView.tsx`, `web/src/views/GamesView.tsx`
- Create: `web/src/components/GameTable.tsx`, `web/src/components/ShotCourt.tsx`, `web/src/components/CoverageNote.tsx`, `web/src/components/CompareTeams.tsx`
- Modify: `web/src/App.tsx`, `web/src/styles.css`

**Interfaces:**
- Each view receives `{dataset: SeasonDataset, teamId: string|null, compareTeamId: string|null}`.
- `ShotCourt` receives `{shots: ShotRecord[], homeTeam: string, awayTeam: string}` and draws only supplied coordinates.
- `CoverageNote` receives the selected season coverage and explains which sources/fields are present.

- [x] **Step 1: Build the summary from completed scores and observed sample size**

  Display wins/losses, points for/against, recent results, sample size, and coverage only where the required completed scores exist. Label the observation period and show official source links.

- [x] **Step 2: Build team comparison and shot views**

  Compare only directly supported outcomes; do not calculate possession or four-factor metrics. Load shot files on first entry to Arremessos, scope them to selected team and season, and explain when the source has no coordinates.

- [x] **Step 3: Build athlete and game views**

  Add athlete search, stat sorting for available fields, athlete source links, and a game list with score, date, competition, per-game coverage markers, and source link. Preserve separate stat availability and scope; never coerce missing values to zero. The current snapshots do not include per-game athlete logs, so do not imply that they do.

- [x] **Step 4: Finish visual hierarchy and responsive layouts**

  Apply the approved charcoal/navy, coral, and turquoise system; use clear typography and compact data cards/tables. Keep table scrolling inside its panel and prevent page-level horizontal overflow.

### Task 4: Publish the SPA and Remove the Conflicting Demo Product

**Files:**
- Modify: `.github/workflows/daily_sync.yml`
- Modify: `README.md`
- Remove from tracked publication outputs: `index.html`, `docs/index.html`, `docs/exports/atlas_payload.json`, `docs/exports/teams_advanced.json`, `docs/exports/players_advanced.json`, `docs/exports/markov_models.json`, `docs/exports/metric_catalog.json`
- Preserve: `docs/exports/nbb_observed.json`, `docs/exports/cbi_observed.json`

**Interfaces:**
- Workflow publishes only the Vite build directory `web/dist` through `actions/upload-pages-artifact` and `actions/deploy-pages`; commit only observed source snapshots back to the repository after sync, not generated UI assets.
- README documents Python data sync, Node frontend development/build, supported data, limits, and the one-time external Pages source setting required for Actions deployment.

- [x] **Step 1: Update workflow to build and deploy GitHub Pages artifact**

  Install Python and Node, run source sync/export, install frontend dependencies from the lockfile, build the app, configure Pages artifact upload/deploy, and keep the scheduled workflow serialized. Do not alter GitHub repository settings from this code change.

- [x] **Step 2: Remove stale generated demo pages and exports**

  Remove the superseded HTML and JSON outputs and update ignore/publication rules so later syncs do not recreate them. Retain observed collector snapshots and Python analytical modules that are no longer exposed in the production app.

- [x] **Step 3: Rewrite product and operating documentation**

  Replace claims about Chronos, Markov, predictions, and four factors with the observed-data scope, coverage limitations, local commands, and GitHub Pages setup steps.

- [x] **Step 4: Compile the frontend and confirm deploy inputs**

  Run `npm ci` and `npm run build` from `web/`; expected result is `web/dist/index.html`, bundled app assets, manifest, and data files at fetchable relative paths.
