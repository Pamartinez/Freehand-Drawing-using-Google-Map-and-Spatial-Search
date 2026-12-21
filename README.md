<div align="center">

# Freehand Search

**Draw a loop on a map. Get only the listings inside it.**

Freehand polygon search with C# spatial types on the server and JSTS in the browser. Built on .NET 10 with Google Maps as the default map (add a key in `site/src/lib/google/config.js`) and a Leaflet and OpenStreetMap fallback that needs no key. The front end is built with Stencil.

[![CI](https://github.com/Pamartinez/Freehand-Drawing-using-Google-Map-and-Spatial-Search/actions/workflows/ci.yml/badge.svg)](https://github.com/Pamartinez/Freehand-Drawing-using-Google-Map-and-Spatial-Search/actions/workflows/ci.yml)
[![Pages](https://github.com/Pamartinez/Freehand-Drawing-using-Google-Map-and-Spatial-Search/actions/workflows/pages.yml/badge.svg)](https://pamartinez.github.io/Freehand-Drawing-using-Google-Map-and-Spatial-Search/)
![.NET 10](https://img.shields.io/badge/.NET-10-512BD4)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[Live demo](https://pamartinez.github.io/Freehand-Drawing-using-Google-Map-and-Spatial-Search/)** · **[Article](https://pamartinez.github.io/Freehand-Drawing-using-Google-Map-and-Spatial-Search/?page=article)** · **[Run it locally](#getting-started)**

![The demo after the Watch it draw run: a loop around downtown Austin, 60 matching pins, and the results list](docs/screenshot-desktop.png)

</div>

## Contents

- [The problem](#the-problem)
- [How it solves it](#how-it-solves-it)
- [Features](#features)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [API](#api)
- [Spatial engines](#spatial-engines)
- [Testing](#testing)
- [Project layout](#project-layout)
- [Limitations](#limitations)
- [Credits](#credits)
- [License](#license)

## The problem

Search boxes and filters are a poor fit for "somewhere around here". A buyer looking for a home, or a dispatcher looking for trucks, thinks in shapes on a map: this neighbourhood, but not that highway. A radius or a rectangle never matches the shape they have in mind.

A freehand shape fixes that, and it brings its own problems:

| What goes wrong | Why |
| --- | --- |
| The search returns nearly everything | SQL geography reads a ring by its winding. Draw clockwise and the database may treat the inside as "the whole earth except your shape". |
| The query throws on some strokes | A stroke that crosses itself is not a valid polygon. |
| It breaks on a comma-decimal machine | Building the shape as text with the machine's culture writes `-97,89` instead of `-97.89`. |
| Touch devices scroll the page instead of drawing | The browser takes the gesture before the map sees it. |
| The page cannot run C# | A static host such as GitHub Pages has no server code. |

## How it solves it

Each stroke goes through the same stages, and the page shows every one of them under the map:

1. **Capture** the stroke as points and close it into a ring.
2. **Check the direction.** A ring wound the wrong way is flipped (`ReorientObject` in SQL geography).
3. **Make it valid.** A self-crossing stroke is split into simple pieces.
4. **Bounding box.** Listings outside the shape's rectangle are dropped first, which is cheap.
5. **Inside test.** The remaining listings are tested against the shape.

The C# API runs these stages with `SqlGeography`, or NetTopologySuite where `SqlGeography` is not available. When there is no API, as on GitHub Pages, the page runs the same stages in the browser with [JSTS](https://github.com/bjornharrtell/jsts), a JavaScript port of the library behind NetTopologySuite. Against the real C# server, the browser pipeline returned the same listings on 50 test shapes, including bow-ties.

## Features

- **Freehand drawing** with mouse, touch or pen, using pointer events.
- **Self-crossing strokes** are repaired instead of rejected.
- **Pipeline panel** that shows the real shape at each stage, with counts and timings.
- **Two search paths** behind one page. It asks `GET /api/info` first and falls back to the browser if nothing answers.
- **Watch it draw**, a scripted run of the whole flow with no pointer needed. It respects reduced-motion settings.
- **Phone layout** with a Draw toggle, a results bottom sheet, and a map that stays still while you draw.
- **Light and dark themes**.
- **Two maps, one page.** Google Maps is used when a key is set in `site/src/lib/google/config.js`, otherwise Leaflet and OpenStreetMap. Add `?map=leaflet` or `?map=google` to force one. Leaflet and JSTS are vendored.

<div align="center">
<img src="docs/screenshot-mobile.png" alt="The phone layout: control buttons on top, the drawn shape on the map, and the results sheet underneath" width="280">
</div>

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/architecture-dark.png">
  <img src="docs/architecture.png" alt="A stroke goes from the pointer through map-drawing.js to api.js. If the C# API answers, it searches with SqlGeography or NetTopologySuite. If not, pipeline.js searches in the browser with JSTS. Both send matches to the results list and pipeline panel.">
</picture>

Vector versions: [light](docs/architecture.svg), [dark](docs/architecture-dark.svg).

| Layer | Technology |
| --- | --- |
| Map | Leaflet 1.9.4, OpenStreetMap tiles |
| Front end | Plain ES modules, no build step, no npm |
| Browser search | JSTS 2.12.1 (`IndexedPointInAreaLocator`, `Polygonizer`) |
| Server | ASP.NET Core minimal API on .NET 10 |
| Server search | `Microsoft.SqlServer.Types` 170 or NetTopologySuite |
| Tests | xUnit for the API, `node:test` for the browser code |
| Hosting | GitHub Pages for the demo, GitHub Actions for CI and deploy |

## Getting started

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download) for the C# version and Node.js 20 or newer to run the browser tests. The front end itself needs neither.

**C# version.** It serves the page and the API together:

```
dotnet run --project src/FreehandDrawing.Api
```

Open the address it prints. The results panel says "Searched on the C# server".

**Browser-only version.** Build the site (`cd site && npm ci && npm run build`), then point any static file server at `site/www`, for example `npx serve site/www`. The panel then says "Searched in your browser with JSTS".

## API

### `POST /api/search`

Send the bounding box and the ring of the drawn shape. Longitude and latitude are in degrees.

```json
{
  "minLat": 30.255,
  "minLng": -97.76,
  "maxLat": 30.285,
  "maxLng": -97.72,
  "geographies": [
    { "latitude": 30.27, "longitude": -97.75 },
    { "latitude": 30.28, "longitude": -97.73 },
    { "latitude": 30.26, "longitude": -97.73 }
  ]
}
```

Response:

```json
{
  "engine": "SqlGeography",
  "count": 12,
  "matches": [
    { "id": 1, "name": "3007 Cedar St", "area": "Downtown", "beds": 1, "priceK": 740, "latitude": 30.274629, "longitude": -97.739722 }
  ]
}
```

A shape with fewer than three distinct points returns `400` with `{ "error": "..." }`.

### `GET /api/info`

Returns `{ "engine": "..." }`. The page uses it to decide where to search.

## Spatial engines

| Engine | Where it runs | Notes |
| --- | --- | --- |
| `SqlGeographyEngine` | Windows | `SqlGeography` from `Microsoft.SqlServer.Types` 170: `STGeomFromText`, `MakeValid`, `ReorientObject`, `STIntersects`. The package loads on .NET 10, but its native library ships for Windows only. |
| `NtsEngine` | Anywhere | NetTopologySuite. Picked automatically when `SqlGeography` cannot load. |

Choose one with `Spatial:Engine` set to `auto` (default), `sql` or `nts`:

```
dotnet run --project src/FreehandDrawing.Api -- --Spatial:Engine=nts
```

## Testing

```
dotnet test
node --test tests/spatial.test.mjs tests/pipeline.test.mjs
```

- The C# tests run every case against both engines and require the same matches.
- The browser tests compare JSTS with a plain ray-casting search on random simple shapes, and check that random self-crossing scribbles never throw.
- CI runs the C# tests on Windows (both engines) and Linux (NetTopologySuite only), plus the node tests.

## Project layout

```
site/                       Stencil project (npm run build writes site/www)
  src/components/           fh-app, fh-hero, fh-demo, fh-pipeline, fh-how, fh-code, fh-article, fh-footer
  src/lib/                  map-drawing, pipeline, pipeline-panel, results-panel, api, autoplay; lib/google for Google Maps
  data/                     sample data (site/data/points.json)
  vendor/                   Leaflet and JSTS, copied in
src/FreehandDrawing.Api/    .NET 10 API
  Models/                   ApiGeographyInformation, ApiGeography, Location
  Services/                 SearchService (ApplyMapPolygon), LocationStore
  Spatial/                  ISpatialEngine, SqlGeographyEngine, NtsEngine
tests/                      xUnit tests for the API; node tests for the browser search
tools/generate-points.mjs   rebuilds the sample data
```

## Limitations

- The 200 listings are made-up sample data. Replace `site/data/points.json` to use your own.
- Map tiles come from OpenStreetMap's public server, which is meant for light use. Use another tile provider for real traffic.
- Touch drawing has been tried in a desktop browser's phone emulation, not yet on a real phone.
- A shape that crosses the 180th meridian is not handled.
- `SqlGeography` needs Windows. Elsewhere the API uses NetTopologySuite.
- JSTS is under the Eclipse Distribution License 1.0. Its license text sits next to it in `site/vendor/jsts/`.

## Credits

Based on the Code Project article "Freehand Drawing using Google Map and Spatial Search". This version swaps Google Maps for Leaflet and OpenStreetMap, which need no API key, and moves the server code from .NET Framework to .NET 10.

## License

MIT. See [LICENSE](LICENSE).
