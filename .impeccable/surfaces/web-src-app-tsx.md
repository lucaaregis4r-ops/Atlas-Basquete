---
version: 1
slug: "web-src-app-tsx"
primary_target: "web/src/App.tsx"
related_targets: []
---

# Atlas scouting app

Scope: the web app in `web/`; visitor mode: Operate.

## Visitor and task

Coaches and scouts select a competition, season, and team to review observed results before a game. They can compare a second team, inspect shot locations when published, review player records, and trace every game to its official source. The proof is the source record, visible sample size, and source coverage. Unknowns stay unavailable. The supplied simulator is a navigation reference only.

## Direction contract

**THESIS:** Give a team a readable season portrait, with the size and origin of each sample always in view. Refuse the standard dashboard where every metric has equal weight and its source disappears.

**OWN-WORLD:** Caderno esportivo de temporada. Use the confirmed graphite and deep-blue ground (`#0B121A`, `#14212F`), warm-neutral ink (`#F1F2EE`), coral for the chosen team (`#F07164`), and turquoise for confirmed comparison or coverage (`#42C6B2`). Precise editorial typography, tabular numerals, fine separators, restrained surfaces, and no ornamental statistics.

**STORY:** The scout identifies a competition, season, and team; reads campaign and recent form against a named sample; opens a tab for teams, shots, athletes, or games; follows a result to its official source.

**FIRST VIEWPORT:** A compact Atlas header names the active competition and freshness. The horizontal five-area navigation sits directly below it. One context row keeps competition, season, primary team, and optional comparison in view. The summary gives the selected team's record and recent results the dominant space; an adjacent evidence panel identifies the available sample and source. A short list of observed games begins before the fold. With no team selected, this same composition leads with an explicit selection prompt and a useful empty state, never invented values.

**FORM:** Assigned direction, “Caderno esportivo de temporada,” position 6 in the concept list; `seed:46d193dea19e6c4d`. Code-led implementation for this run; the user's brief already fixes the layout pattern and palette, and the text-only direction card supplies the remaining composition. Signature interaction: the evidence strip expands in place to show exactly which reports, individual boxscores, and mapped shots support the current slice, without losing the selected team or active area.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved decisions

- The GitHub Pages repository setting must point to GitHub Actions before the workflow can publish.
- Shot coordinates exist only for covered LNB games; CBI supplies no shot map.
- “Team comparison” means observed season outcomes, not a prediction of a future matchup.
