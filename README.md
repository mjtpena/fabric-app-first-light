# First Light (Commute Window)

For each commute corridor, First Light estimates road-surface (not air) temperature per segment by the hour, applies transparent frost and ice rules, and finds the lowest-hazard departure window. The duty manager issues an advisory (normal, leave-early, leave-late, stay-home) and any deviation from the model is reasoned and logged. It scores corridor segments and hours, never commuters.

![Screenshot](apps/first-light/docs/screenshot.png)


## This repository

```text
apps/first-light/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & rules supported

A site with a 40-minute commute over a bridge, a hill, and a shaded cutting gets one regional air-temperature forecast. Bridges frost at 04:00 while the air is still +2 °C, and the sun clears shaded cuttings hours later. First Light implements the NOAA sunrise equation, radiative cooling and solar gain surface-temperature physics, friction-based hazard scoring, and a 04:30 corridor-time advisory lock with reasoned overrides.

## What it looks like

A bronze sundial on a snowy plinth maps 24 hours (midnight at the bottom) across concentric rings — one per road segment, outermost first. An outer sky band marks night and daylight, the gnomon's shadow tracks the selected hour, and an amber arc marks the recommended departure window beside the usual-start notch.

- **Lenses (`1`–`5`):** Hazard, Surface temp, Condition, Daylight, Field reports.
- **Tools:** **Gnomon** (departure planner), **Hour book** (hourly forecast editor & CSV import), **Wayside notes** (append-only field observations), **Notice board** (advisories with model vs call).
- **Fallbacks:** Pure SVG centrepiece (no WebGL required), reduced-motion transitions disabled, full accessible segment × hour List view.

## Prerequisites

- Microsoft Fabric Apps workload enabled on a Fabric capacity workspace
- Workspace Edit permission
- Node.js 20+

## Run locally

```bash
# At repo root
npm install

# Demo mode (seeded, persona switcher, port 5323)
cd apps/first-light
npm run dev

# Connected to Fabric
npm run dev:fabric
```

## Deploy

```bash
cd apps/first-light
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
cd apps/first-light
npm run seed:fabric -- --admin-email you@org.com
```

The first persona in `src/app.config.ts` (Duty manager) is the default admin.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `Corridor` | Commute route metadata, coordinates, usual start, latest arrival | Authenticated read/create; update/delete owner (`createdBy`) |
| `Segment` | Ordered corridor segments (`bridge`, `hill`, `shaded-cutting`, `open-road`, `tunnel-portal`) | Authenticated read/create; update/delete owner (`createdBy`) |
| `HourForecast` | Hourly air temp, dew point, precip, wind, cloud (unique per corridor+hour) | Authenticated read/create; update/delete owner (`createdBy`) |
| `Advisory` | Append-only daily call vs model recommendation | Authenticated read; create `issuedBy = claims.sub` + admin in domain; no update/delete |
| `Observation` | Append-only field condition reports | Authenticated read; create `createdBy = claims.sub`; no update/delete |

## Known limits

- Admin-only advisory issuance and uniqueness of `(corridorId, hour)` are enforced in `src/domain/store.ts` because Rayfin's row-policy DSL does not express cross-row uniqueness or role-table joins.
- Surface temperature and friction coefficients are transparent operational models, not a certified road-weather station feed.

## Later

- Connect live RWIS road-surface sensors via Fabric Eventhouse.
- Push morning advisories to site shift channels automatically at 04:30.

## Gallery

- **Title:** 12 Days of Fabric Apps: Day 10.1 – First Light
- **Blurb:** Bridges frost over at +2 °C air temperature hours before sunrise. First Light models hourly road-surface temperature across every bridge, hill, and shaded cutting on your commute corridors using the NOAA sunrise equation and transparent friction rules. A bronze sundial visualises 24-hour segment hazards and highlights the safest departure window, while duty managers issue reasoned advisories with a 04:30 lock. Built for AI at Work on Microsoft Fabric Apps — scoring road segments and hours, never commuters.
- **Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
