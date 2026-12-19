# Freehand Search

## Live demo

**[Open the live demo](https://pamartinez.github.io/Freehand-Drawing-using-Google-Map-and-Spatial-Search/)** and press **Watch it draw**, or draw your own loop. It runs entirely in your browser.

Draw a loop on a map with a mouse or a finger and get only the listings inside it. The listings are made-up sample data around Austin, Texas.

![The demo after the Watch it draw run: a loop around downtown Austin, 60 matching pins, and the results list](docs/screenshot-desktop.png)

The page is a plain static site in [`site/`](site). A .NET 10 API in [`src/`](src) does the same search in C#, and serves the page too. The page tries the API first. If nothing answers, as on GitHub Pages, it runs the same stages in the browser with [JSTS](https://github.com/bjornharrtell/jsts), a JavaScript port of the library behind NetTopologySuite, and lays them out under the map.

There is a longer write-up in [`site/article.html`](site/article.html): how the stroke becomes a polygon, why drawing direction matters to SQL geography, and what changes on .NET 10.

<img src="docs/screenshot-mobile.png" alt="The phone layout: control buttons on top, the drawn shape on the map, and the results sheet underneath" width="280">

## Run it

C# version (serves the page and the API):

```
dotnet run --project src/FreehandDrawing.Api
```

Open the address it prints. The results panel says "Searched on the C# server".

Browser-only version: point any static file server at the `site` folder. The panel then says "Searched in your browser with JSTS".

Tests:

```
dotnet test
node --test tests/spatial.test.mjs tests/pipeline.test.mjs
```

## The two C# engines

| Engine | Where it runs | Notes |
| --- | --- | --- |
| `SqlGeographyEngine` | Windows | `SqlGeography` from `Microsoft.SqlServer.Types` 170: `STGeomFromText`, `MakeValid`, `ReorientObject`, `STIntersects`. Its native library ships for Windows only. |
| `NtsEngine` | Anywhere | NetTopologySuite. Picked automatically when `SqlGeography` cannot load. |

Force one with `Spatial:Engine` set to `auto`, `sql` or `nts`, for example `dotnet run --project src/FreehandDrawing.Api -- --Spatial:Engine=nts`. The tests run each case against both engines.

## Layout

```
site/                       the static page, article and sample data (site/data/points.json)
src/FreehandDrawing.Api/    .NET 10 API: POST /api/search, GET /api/info
tests/                      xUnit tests for the API, node tests for the browser search (`pipeline.test.mjs` checks JSTS against a plain ray-casting search)
tools/generate-points.mjs   rebuilds the sample data
```

## Notes

- Map tiles come from OpenStreetMap's public server, which is meant for light use. Use another tile provider for anything with real traffic.
- Drawing needs a pointer. The **Watch it draw** button shows the whole flow without one.
- A shape that crosses the 180th meridian is not handled.
- Leaflet and JSTS are copied into `site/vendor/` so the page needs no CDN. JSTS is under the Eclipse Distribution License 1.0; its license text sits next to it.

## License

MIT. See [LICENSE](LICENSE).
