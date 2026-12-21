export type Engine = 'google' | 'leaflet';

export interface Snippet { title: string; lang: string; note: string; code: string }

const DRAWING_CODE = (controlGuard: string, polygon: string) => `el.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
  if (e.target.closest('${controlGuard}')) return;
  e.preventDefault();
  el.setPointerCapture(e.pointerId);
  this.startStroke(at(e), e.pointerId);
});

el.addEventListener('pointermove', (e) => {
  if (this.#stroke?.pointerId === e.pointerId) this.extendStroke(at(e));
});

// On pointerup, finishStroke() thins the points, rejects shapes that are too small,
// and turns the polyline into ${polygon}.`;

export const drawingSnippet = (engine: Engine): Snippet => ({
  title: "Drawing on the map",
  lang: "JavaScript",
  note: "Pointer events cover mouse, touch and pen with one code path. While drawing, the map stops panning so the finger draws instead of dragging.",
  code: engine === 'google'
    ? DRAWING_CODE("button, .gmnoprint, .gm-bundled-control", 'a google.maps.Polygon')
    : DRAWING_CODE('.leaflet-control', 'an L.polygon'),
});

export const SHARED_SNIPPETS: Snippet[] = [
  {
    "title": "Closing the ring and making it valid",
    "lang": "C#",
    "note": "The drawing arrives as a list of points. The server closes it, then asks the spatial engine for a valid polygon. SQL geography treats a ring wound the wrong way as everything except your shape, so the smaller of the two readings is the one you drew.",
    "code": "public string ValidatePolygonIntersects(ApiGeographyInformation searchParams)\n{\n    var ring = new List<ApiGeography>();\n    foreach (var g in searchParams.Geographies ?? [])\n    {\n        if (ring.Count == 0 || ring[^1].ToString() != g.ToString())\n            ring.Add(g);\n    }\n\n    if (ring.Select(g => g.ToString()).Distinct().Count() < 3)\n        throw new InvalidShapeException(\"Draw a larger shape: at least 3 distinct points are needed.\");\n\n    if (ring[0].ToString() != ring[^1].ToString())\n        ring.Add(ring[0]);\n\n    var bboxWkt = $\"POLYGON(({string.Join(\" , \", ring)}))\";\n    return engine.GetValidGeography(bboxWkt);\n}\n\n// SqlGeographyEngine\npublic string GetValidGeography(string area)\n{\n    var bboxWkt = SqlGeography.STGeomFromText(new SqlChars(area), 4326);\n\n    var g = bboxWkt.MakeValid();\n    var g2 = g.ReorientObject();\n\n    var geographyReturn = g.STArea() > g2.STArea() ? g2 : g;\n    return geographyReturn.STAsText().ToSqlString().Value;\n}"
  },
  {
    "title": "Searching inside the area",
    "lang": "C#",
    "note": "The bounding box is a cheap first filter. Only the points that pass it are tested against the shape.",
    "code": "public IReadOnlyList<Location> ApplyMapPolygon(ApiGeographyInformation @params)\n{\n    var area = ValidatePolygonIntersects(@params);\n    var polygon = engine.BuildMatcher(area);\n\n    var (minLat, minLng, maxLat, maxLng) = BoundsOf(@params);\n\n    return store.All\n        .Where(c => c.Latitude >= minLat && c.Latitude <= maxLat &&\n                    c.Longitude >= minLng && c.Longitude <= maxLng)\n        .Where(c => polygon.Intersects((double)c.Latitude, (double)c.Longitude))\n        .ToList();\n}"
  },
  {
    "title": "The same search in the browser",
    "lang": "JavaScript",
    "note": "GitHub Pages cannot run C#, so this page runs the same stages with JSTS, a JavaScript port of the engine behind NetTopologySuite. It splits a crossing outline at its crossings, the way MakeValid() does.",
    "code": "const line = gf.createLineString(coords);\nconst noded = line.union(line.getStartPoint());   // split at every crossing\n\nconst polygonizer = new jsts.operation.polygonize.Polygonizer();\npolygonizer.add(noded);\nconst shape = gf.createMultiPolygon(polygonizer.getPolygons().toArray());\n\nconst matches = inBox.filter((c) =>\n  shape.intersects(gf.createPoint(new jsts.geom.Coordinate(c.longitude, c.latitude))));"
  }
];
