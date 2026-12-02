# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, TypeScript, and Vite for the static frontend; Python remains the collection and export pipeline. GitHub Pages is the deployment target.

## Users

Basketball coaches and scouts preparing to study a team and plan for a game.

## Product Purpose

Atlas helps a coach or scout study Brazilian basketball teams, review observed results and available athlete records, and prepare a game with source coverage visible.

## Positioning

The product organizes public LNB and CBI/Go Champs records into a scouting workflow and distinguishes verified results, partial reports, player box scores, and shot coordinates. NBB game projections add an explicitly exploratory forecasting layer.

## Operating Context

Users choose a competition and season, select a team, optionally compare another team, and move between summary, teams, shots, athletes, and games. They need to open sources and judge sample size while preparing a game, on desktop or phone.

## Capabilities and Constraints

- Public, static web app hosted on GitHub Pages; no account or continuously running service.
- Python collectors maintain the official LNB and CBI/Go Champs source snapshots and preserve known data when an upstream refresh fails.
- Data availability varies by competition and season. Unknown values remain unavailable; they are not replaced with zero or league averages.
- The current source data includes NBB/LNB schedules, published season athlete averages, partial LNB event and shot records, and partial CBI game box scores.
- For teams with LNB shot reports, the app summarizes observed shot selection by approximate court zone and period, with coverage and optional opponent comparison visible.
- NBB forecasts use Chronos-2 over observed final scores and cover only published fixtures within 14 days; they do not incorporate lineups, injuries, expected minutes, or market information and are not calibrated probabilities.
- NBB standings show current rank and campaign from observed LNB results, then estimate final wins and position over the 34-game regular season using the observed Pythagorean win rate. The projected record can be fractional and is not an official standings guarantee.
- Platform hit rate compares the last saved pregame P50 winner pick with the final result, records the sample size, and reports mean absolute score error. The record begins only after forecasts and final results coexist; historical forecasts are never reconstructed.
- Defensive eFG allowed appears only when valid opponent shot attempts and makes are available, with its game coverage shown; athlete leaders use official published averages.
- The app does not derive unsupported possession or four-factor metrics or invent shot coordinates.
- Primary UI labels and guidance are in Brazilian Portuguese.

## Brand Commitments

- Product name: Atlas do Basquete.
- The supplied Simulador do Brasileirão is a navigation reference only. Preserve a compact horizontal section navigation with a clear active item, but create a distinct visual identity and do not reuse its colors, logo, copy, or components.
- The approved design direction uses a graphite/navy base with coral and turquoise accents.

## Evidence on Hand

- Observed LNB/NBB data: `docs/exports/nbb_observed.json`.
- Observed CBI/Go Champs data: `docs/exports/cbi_observed.json`.
- The existing repository also has a demo fallback dataset and generated pages; these are not authoritative product evidence and must not enter production output.

## Product Principles

- Make the team study workflow clear from the first screen.
- Show sample size, source, date, and coverage beside the records they qualify.
- Keep official results distinct from partial play-by-play and player statistics.
- Prefer a clear unavailable state over an unsupported number.

## Accessibility & Inclusion

- Support keyboard navigation and visible focus.
- Keep page content usable on narrow screens without page-level horizontal overflow.
