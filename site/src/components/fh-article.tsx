import { Component, h } from '@stencil/core';

const CODES: string[] = [
  "<div class=\"map-wrap\" id=\"map-wrap\">\n  <div id=\"map\" role=\"application\" aria-label=\"Map of Austin. Turn on Draw, then drag to outline an area.\"></div>\n\n  <div class=\"panel\" id=\"panel\">\n    <h2 class=\"panel-title\">Draw an area</h2>\n    <p class=\"panel-hint\" id=\"hint\">Turn on Draw, then drag across the map.</p>\n    <div class=\"panel-actions\" id=\"actions\"></div>\n    <p class=\"panel-status\" id=\"status\" role=\"status\" aria-live=\"polite\"></p>\n  </div>\n  ...\n</div>",
  "#listen() {\n  const el = this.map.getContainer();\n  const { signal } = this.#abort;\n  const at = (e) => this.map.mouseEventToLatLng(e);\n\n  el.addEventListener('pointerdown', (e) => {\n    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;\n    if (e.target.closest('.leaflet-control')) return;\n    e.preventDefault();\n    el.setPointerCapture(e.pointerId);\n    this.startStroke(at(e), e.pointerId);\n  }, { signal });\n\n  el.addEventListener('pointermove', (e) => {\n    if (this.#stroke?.pointerId === e.pointerId) this.extendStroke(at(e));\n  }, { signal });\n\n  const end = (e) => {\n    if (this.#stroke?.pointerId !== e.pointerId) return;\n    if (e.type === 'pointercancel') this.cancelStroke();\n    else this.finishStroke();\n  };\n  el.addEventListener('pointerup', end, { signal });\n  el.addEventListener('pointercancel', end, { signal });\n\n  document.addEventListener('keydown', (e) => {\n    if (e.key === 'Escape') this.cancelStroke();\n  }, { signal });\n}",
  "enableDrawing() {\n  if (this.active) return;\n  const { map } = this;\n  this.#abort = new AbortController();\n  for (const h of ['dragging', 'touchZoom', 'doubleClickZoom', 'scrollWheelZoom', 'boxZoom', 'keyboard']) map[h].disable();\n  this.root.classList.add('draw-on');\n  this.#listen();\n}\n\ndisableDrawing() {\n  if (!this.active) return;\n  this.cancelStroke();\n  this.#abort.abort();\n  this.#abort = null;\n  const { map } = this;\n  for (const h of ['dragging', 'touchZoom', 'doubleClickZoom', 'scrollWheelZoom', 'boxZoom', 'keyboard']) map[h].enable();\n  this.root.classList.remove('draw-on');\n}",
  "startStroke(latlng, pointerId = null) {\n  this.clearShape();\n  const line = L.polyline([latlng], { className: 'stroke', interactive: false }).addTo(this.map);\n  const closer = L.polyline([latlng, latlng], { className: 'closer', interactive: false }).addTo(this.map);\n  this.#stroke = { points: [latlng], line, closer, pointerId };\n  this.dispatchEvent(new CustomEvent('strokestart'));\n}\n\nextendStroke(latlng) {\n  const s = this.#stroke;\n  if (!s) return;\n  s.points.push(latlng);\n  s.line.addLatLng(latlng);\n  s.closer.setLatLngs([latlng, s.points[0]]);\n}\n\ncancelStroke() {\n  if (!this.#stroke) return;\n  this.#removeStrokeLayers();\n  this.#stroke = null;\n  this.dispatchEvent(new CustomEvent('cancel'));\n}\n\nfinishStroke() {\n  const s = this.#stroke;\n  if (!s) return;\n  this.#stroke = null;\n  this.#removeStrokeLayers(s);\n\n  const points = thin(s.points.map((p) => ({ latitude: p.lat, longitude: p.lng })));\n  if (validateRing(toRing(points)) || this.#tooSmall(s.points)) {\n    this.dispatchEvent(new CustomEvent('toosmall'));\n    return;\n  }\n  this.poly = L.polygon(points.map((p) => [p.latitude, p.longitude]), { className: 'shape', interactive: false }).addTo(this.map);\n  this.dispatchEvent(new CustomEvent('drawn', { detail: this.getData() }));\n}",
  "getData() {\n  const ring = this.poly.getLatLngs()[0];\n  const b = L.latLngBounds(ring);\n  return {\n    minLat: b.getSouth(), minLng: b.getWest(), maxLat: b.getNorth(), maxLng: b.getEast(),\n    geographies: ring.map((p) => ({ latitude: p.lat, longitude: p.lng })),\n  };\n}",
  "{\n  \"minLat\": 30.2701, \"minLng\": -97.7502,\n  \"maxLat\": 30.2989, \"maxLng\": -97.7311,\n  \"geographies\": [\n    { \"latitude\": 30.2862, \"longitude\": -97.7502 },\n    { \"latitude\": 30.2989, \"longitude\": -97.7433 },\n    { \"latitude\": 30.2701, \"longitude\": -97.7311 }\n  ]\n}",
  "public class ApiGeographyInformation\n{\n    public decimal MinLat { get; set; }\n    public decimal MinLng { get; set; }\n    public decimal MaxLat { get; set; }\n    public decimal MaxLng { get; set; }\n\n    public List<ApiGeography> Geographies { get; set; } = [];\n}\n\npublic class ApiGeography\n{\n    public decimal Latitude { get; set; }\n    public decimal Longitude { get; set; }\n\n    // WKT order: longitude first. Invariant culture so \"-97,89\" never ends up in the string.\n    public override string ToString() => string.Create(CultureInfo.InvariantCulture, $\"{Longitude} {Latitude}\");\n}",
  "public string ValidatePolygonIntersects(ApiGeographyInformation searchParams)\n{\n    var ring = new List<ApiGeography>();\n    foreach (var g in searchParams.Geographies ?? [])\n    {\n        if (ring.Count == 0 || ring[^1].ToString() != g.ToString())\n            ring.Add(g);\n    }\n\n    if (ring.Select(g => g.ToString()).Distinct().Count() < 3)\n        throw new InvalidShapeException(\"Draw a larger shape: at least 3 distinct points are needed.\");\n\n    if (ring[0].ToString() != ring[^1].ToString())\n        ring.Add(ring[0]);\n\n    var bboxWkt = $\"POLYGON(({string.Join(\" , \", ring)}))\";\n    return engine.GetValidGeography(bboxWkt);\n}",
  "public string GetValidGeography(string area)\n{\n    var bboxWkt = SqlGeography.STGeomFromText(new SqlChars(area), Srid);\n\n    var g = bboxWkt.MakeValid();\n    var g2 = g.ReorientObject();\n\n    var geographyReturn = g.STArea() > g2.STArea() ? g2 : g;\n    return geographyReturn.STAsText().ToSqlString().Value;\n}",
  "Create PROCEDURE [dbo].[pr_GetValidGeography]\n(\n   @bboxWkt varchar(max)\n)\nAS\nBEGIN\n    DECLARE @g geography = geography::STGeomFromText(@bboxWkt, 4326).MakeValid();\n    DECLARE @g2 geography = @g.ReorientObject().MakeValid();\n    DECLARE @geographyReturn geography;\n    IF(@g.STArea() > @g2.STArea())\n        SET @geographyReturn = @g2;\n    ELSE\n        SET @geographyReturn = @g;\n\n    SELECT @geographyReturn.STAsText() AS 'geography'\nEND",
  "public IReadOnlyList<Location> ApplyMapPolygon(ApiGeographyInformation @params)\n{\n    var area = ValidatePolygonIntersects(@params);\n    var polygon = engine.BuildMatcher(area);\n\n    var (minLat, minLng, maxLat, maxLng) = BoundsOf(@params);\n\n    return store.All\n        .Where(c => c.Latitude >= minLat && c.Latitude <= maxLat &&\n                    c.Longitude >= minLng && c.Longitude <= maxLng)\n        .Where(c => polygon.Intersects((double)c.Latitude, (double)c.Longitude))\n        .ToList();\n}",
  "public string GetValidGeography(string area)\n{\n    var geometry = new WKTReader().Read(area);\n    return GeometryFixer.Fix(geometry).AsText();\n}",
  "const line = gf.createLineString(coords);\nconst noded = line.union(line.getStartPoint());   // split at every crossing\n\nconst polygonizer = new jsts.operation.polygonize.Polygonizer();\npolygonizer.add(noded);\nconst shape = gf.createMultiPolygon(polygonizer.getPolygons().toArray());\n\nconst locator = new jsts.algorithm.locate.IndexedPointInAreaLocator(shape);\nconst matches = inBox.filter((c) =>\n  locator.locate(new jsts.geom.Coordinate(c.longitude, c.latitude)) !== jsts.geom.Location.EXTERIOR);",
  "getDeviceEvent: function (isMobileDevice) {\n    var deviceEvents;\n    if (isMobileDevice) {\n        deviceEvents = {\n            mousedown: 'touchstart',\n            mousemove: 'mousemove',\n            mouseup: 'mouseup'\n        };\n    } else {\n        deviceEvents = {\n            mousedown: 'mousedown',\n            mousemove: 'mousemove',\n            mouseup: 'mouseup'\n        };\n    }\n    return deviceEvents;\n}",
  "function setDrawMode(on) {\n  if (on) drawing.enableDrawing(); else drawing.disableDrawing();\n  syncButtons();\n}\n\nbuttons.draw.addEventListener('click', () => { setDrawMode(!drawing.active); say(drawing.active ? 'Draw mode is on.' : 'Draw mode is off. You can move the map again.'); });",
  ".draw-on #map { touch-action: none; cursor: crosshair; }\n\n/* phones and small tablets */\n@media (max-width: 860px) {\n  .sheet[data-state=\"half\"] { transform: translateY(50%); }\n  .sheet[data-state=\"full\"] { transform: translateY(0); }\n  ...\n}",
  "function keepShapeVisible() {\n  if (!matchMedia('(max-width: 860px)').matches || !drawing.hasShape) return;\n  const sheet = $('sheet');\n  const peek = parseFloat(getComputedStyle(sheet).getPropertyValue('--peek')) || 76;\n  const covered = sheet.offsetHeight * (sheet.dataset.state === 'half' ? 0.5 : 0) - peek;\n  map.fitBounds(drawing.poly.getBounds(), {\n    paddingTopLeft: [24, 120],\n    paddingBottomRight: [24, Math.max(24, covered + 24)],\n    maxZoom: map.getZoom(),\n    animate: !prefersReducedMotion(),\n  });\n}",
  "# the C# version: serves the page and the API\ndotnet run --project src/FreehandDrawing.Api\n\n# tests\ndotnet test\nnode --test tests/spatial.test.mjs tests/pipeline.test.mjs"
];

@Component({ tag: 'fh-article' })
export class FhArticle {
  render() {
    return (
      <article class="prose" id="article">
            <h2 class="article-title">Searching a map by drawing on it</h2>

            <h2>Why I built it</h2>
            <p>I built this for a website that already let people search by radius: pick a point, pick a distance, get everything inside the circle. The people running the site wanted something looser. They wanted visitors to draw the area they meant, freehand, right on the map. A circle is a poor fit for a neighbourhood, a stretch of river, or the half of town you would actually drive to.</p>
            <p>This project is a rebuild of that idea. The first version ran on Google Maps and .NET Framework. This one runs on Google Maps, with Leaflet and OpenStreetMap as a fallback that needs no API key, and it targets .NET 10. The listings you see in the demo are made up.</p>

            <h2>Using the code</h2>
            <p>The page draws with JavaScript and sends the points of your stroke to a C# endpoint. The server turns them into a valid shape and searches inside it. Below, each piece is shown in the order the data moves, using the code from this repository.</p>

            <ol class="flow" aria-label="Request flow">
              <li><strong>Browser</strong><span>Stroke becomes points plus a bounding box</span></li>
              <li><strong>POST /api/search</strong><span>Or the same steps in the browser when no server answers</span></li>
              <li><strong>ValidatePolygonIntersects</strong><span>Close the ring, need 3 distinct points</span></li>
              <li><strong>Spatial engine</strong><span>MakeValid, ReorientObject, keep the smaller area</span></li>
              <li><strong>Filter</strong><span>Box first, then STIntersects on what is left</span></li>
              <li><strong>Matches</strong><span>Back to the page as JSON</span></li>
            </ol>

            <h2>The page</h2>
            <p>The map lives in one <code>div</code>. Next to it is a small control panel. The Draw, Apply, Redraw and Clear buttons are added by <code>main.js</code>, which is where the original's checkbox and two buttons went.</p>
            <p class="code-label">HTML · site/src/components/fh-demo.tsx</p>
        <pre><code>{CODES[0]}</code></pre>

            <h2>Listening for the stroke</h2>
            <p>The first version listened for <code>mousedown</code>, <code>mousemove</code> and <code>mouseup</code>, and swapped <code>mousedown</code> for <code>touchstart</code> on phones. This one uses pointer events, which cover mouse, touch and pen with a single set of handlers. The <code>AbortController</code> signal lets one call remove every listener when drawing is switched off.</p>
            <p class="code-label">JavaScript · site/src/lib/map-drawing.js</p>
        <pre><code>{CODES[1]}</code></pre>

            <h2>Turning the map controls off while you draw</h2>
            <p>While you draw, the map must not pan or zoom, or your finger would drag the map instead of drawing. Switching drawing on disables those handlers and switches the crosshair cursor on. Switching it off puts everything back.</p>
            <p class="code-label">JavaScript · site/src/lib/map-drawing.js</p>
        <pre><code>{CODES[2]}</code></pre>

            <h2>The trick: a line that becomes a shape</h2>
            <p>On pointer down, a polyline starts at the pointer. Each move adds a point to it. On pointer up, the line is swapped for a polygon, which closes the shape. A faint dashed line from the pointer back to the first point shows where it will close.</p>
            <p>Two guards keep stray input out. Escape cancels a stroke in progress, and a stroke smaller than about 24 pixels in both directions is thrown away, so a stray click never turns into a search. Points closer together than a few metres are dropped so the shape stays light.</p>
            <p class="code-label">JavaScript · site/src/lib/map-drawing.js</p>
        <pre><code>{CODES[3]}</code></pre>

            <h2>What goes to the server</h2>
            <p>Two things go over: the points along your stroke, and the smallest box that contains them. Most listings are nowhere near the drawing, and comparing four numbers is far cheaper than testing a polygon, so the box does the first cut.</p>
            <p class="code-label">JavaScript · site/src/lib/map-drawing.js</p>
        <pre><code>{CODES[4]}</code></pre>
            <p>The request body looks like this, cut down to three points. A real stroke has a hundred or so.</p>
            <p class="code-label">JSON · POST /api/search</p>
        <pre><code>{CODES[5]}</code></pre>

            <h2>The classes that carry it</h2>
            <p>These two classes hold the request. <code>ToString()</code> writes a point the way WKT wants it, longitude first. I changed one thing from the old code here. It joined <code>Longitude + " " + Latitude</code>, which on a machine that writes decimals with a comma produces text SQL cannot parse. The new code formats with the invariant culture, and there is a test that runs under <code>de-DE</code>.</p>
            <p class="code-label">C# · src/FreehandDrawing.Api/Models</p>
        <pre><code>{CODES[6]}</code></pre>

            <h2>Checking the drawing</h2>
            <p>The server removes repeated points, requires at least three different ones, closes the ring if the last point is not the first, and builds a WKT polygon. Then it hands the text to the spatial engine.</p>
            <p class="code-label">C# · SearchService.cs</p>
        <pre><code>{CODES[7]}</code></pre>

            <h2>The part that goes wrong: which way you drew</h2>
            <p>The original article notes that the same drawing gives very different results depending on whether it was started from the left or from the right. The cause is how SQL Server's <code>geography</code> type reads a ring. The order of the points decides which side is the inside. Go one way round and you get the shape you drew. Go the other way and you get the whole planet except that shape.</p>
            <p>The fix is to build the polygon, ask for the other reading with <code>ReorientObject()</code>, and keep whichever has the smaller area. A neighbourhood is always smaller than the rest of the Earth. A hand-drawn loop can also cross itself, so <code>MakeValid()</code> runs first. In the tests, a bow-tie stroke comes back as two pieces, and listings inside either piece are found while the gap at the top is not.</p>
            <p class="code-label">C# · SqlGeographyEngine.cs</p>
        <pre><code>{CODES[8]}</code></pre>
            <p>The original article showed two ways to do this. One was a stored procedure that ran the same steps inside SQL Server. This repository drops it, because the code never needed a database, but here it is for comparison.</p>
            <p class="code-label">SQL · from the original article, not used in this repository</p>
        <pre><code>{CODES[9]}</code></pre>

            <h2>Searching inside the shape</h2>
            <p>With a valid polygon, the search is two filters. The bounding box cuts the list down, then <code>STIntersects</code> answers the real question for the points that are left. The original ran this over an empty <code>List&lt;Locations&gt;</code> as a placeholder. Here it runs over 200 sample listings loaded from a JSON file.</p>
            <p class="code-label">C# · SearchService.cs</p>
        <pre><code>{CODES[10]}</code></pre>

            <h2>.NET 10, and the Windows catch</h2>
            <p>The original project targeted .NET Framework 4.7.2 and used <code>Microsoft.SqlServer.DacFx</code> and Entity Framework 6. The code never touched a database, so I dropped Entity Framework. <code>SqlGeography</code> now comes from the <code>Microsoft.SqlServer.Types</code> package, version 170. It loads fine on .NET 10.</p>
            <p>The catch is its native half, which ships for Windows only (x64, x86 and arm64). On Linux or macOS the type cannot load. So the API has two engines behind one interface. <code>SqlGeographyEngine</code> is the code above. <code>NtsEngine</code> uses NetTopologySuite, runs anywhere, and is picked automatically when <code>SqlGeography</code> is not available. You can force one with the <code>Spatial:Engine</code> setting (<code>auto</code>, <code>sql</code> or <code>nts</code>).</p>
            <p class="code-label">C# · NtsEngine.cs</p>
        <pre><code>{CODES[11]}</code></pre>
            <p>NetTopologySuite does flat maths, so winding order cannot turn the shape inside out. The tests still run every case in both directions. They also run each case against both engines, and three loops drawn over the sample data return the same listing IDs from both. Points that sit almost exactly on an edge could differ, because SQL geography curves its edges around the globe and NetTopologySuite draws straight lines. For city-sized shapes I have not seen it matter.</p>

            <h2>GitHub Pages cannot run C#</h2>
            <p>The static version of this page is meant for GitHub Pages, which only serves files. When the page loads it asks <code>/api/info</code>. If a C# server answers, searches go there. If not, the page runs the same stages in the browser with JSTS, a JavaScript port of the library NetTopologySuite comes from. It closes the ring, splits an outline that crosses itself the way <code>MakeValid()</code> does, applies the bounding box, then tests each listing.</p>
            <p class="code-label">JavaScript · site/src/lib/pipeline.js (shortened)</p>
        <pre><code>{CODES[12]}</code></pre>
            <p>Under the map the page lays those stages out, with a drawing of your own shape at each one. The results panel says which engine answered. I compared the browser's answers with the C# server's on 50 shapes, ten of them bow-ties, and the listing IDs were identical every time.</p>

            <h2>On a phone</h2>
            <p>The original handled phones with an <code>isMobile</code> flag. When it was set, <code>mousedown</code> became <code>touchstart</code>. The rest of the events stayed the same.</p>
            <p class="code-label">JavaScript · from the original article</p>
        <pre><code>{CODES[13]}</code></pre>
            <p>Here the same handlers cover mouse, touch and pen, because pointer events fire for all three, so there is no flag to pass around. A phone needs something else instead: a way to tell drawing from panning, since one finger does both.</p>
            <p>That is the Draw button. While it is on, the map's own pan and zoom handlers are off (the code in <em>Turning the map controls off</em> above), and the CSS tells the browser not to scroll or pan from touches on the map. Pointer capture keeps the move events coming even if the finger slides off the map, and only the primary pointer draws, so a second finger does not start a second stroke.</p>
            <p class="code-label">JavaScript · site/src/lib/main.js</p>
        <pre><code>{CODES[14]}</code></pre>
            <p class="code-label">CSS · site/src/global/app.css</p>
        <pre><code>{CODES[15]}</code></pre>
            <p>Switch Draw off and one finger pans and two fingers zoom as usual. The buttons are at least 44 pixels tall, and the page leaves room for the notch and the home bar.</p>
            <p>On a narrow screen the results become a sheet that rises from the bottom. It has three heights: a peek, half the screen and full. You can tap or drag the handle between them. The sheet would cover the shape you just drew, so after a search the map moves the shape into the part you can still see.</p>
            <p class="code-label">JavaScript · site/src/lib/main.js</p>
        <pre><code>{CODES[16]}</code></pre>

            <h2>Limits</h2>
            <ul>
              <li>The listings are random sample data around Austin, Texas.</li>
              <li>Drawing needs a pointer. There is no keyboard way to draw a shape. <em>Watch it draw</em> shows the result without one.</li>
              <li><code>SqlGeography</code> works on Windows only. Everywhere else the NetTopologySuite engine takes over.</li>
              <li>OpenStreetMap's public tile server is meant for light use. Put a different tile provider behind anything with real traffic.</li>
              <li>Touch drawing has been tried in a desktop browser's phone emulation, not yet on a real phone.</li>
              <li>A shape that crosses the 180th meridian is not handled.</li>
            </ul>

            <h2>Run it</h2>
            <p class="code-label">Shell</p>
        <pre><code>{CODES[17]}</code></pre>
            <p>For the browser-only version, build the site with <code>npm run build</code> in <code>site</code> and point any static file server at <code>site/www</code>.</p>

      </article>
    );
  }
}
