import { pointInRing } from './spatial.js';

const svg = (inner) =>
  `<svg viewBox="0 0 240 140" role="img" aria-hidden="true" focusable="false">${inner}</svg>`;

const STROKE = 'fill="none" stroke="var(--primary)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"';
const OPEN_PATH = 'M40 100 C 50 40, 110 30, 150 55 S 205 95, 175 112';

const STEPS = [
  {
    title: 'Draw',
    text: 'A line follows your finger or mouse. Each pointer move adds a point.',
    art: svg(`<path class="anim-draw" ${STROKE} d="${OPEN_PATH}"/>`),
  },
  {
    title: 'Close the shape',
    text: 'When you let go, the last point joins the first and the line becomes a polygon.',
    art: svg(`<path ${STROKE} d="${OPEN_PATH}"/><path class="anim-close" fill="none" stroke="var(--primary)" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round" d="M175 112 L40 100"/>`),
  },
  {
    title: 'Make it valid',
    text: 'A stroke that crosses itself is split into proper pieces, so the search never fails on a messy drawing.',
    art: svg(`<path class="anim-fix-a" fill="none" stroke="var(--dim)" stroke-width="3" stroke-linejoin="round" d="M50 35 L190 105 L190 35 L50 105 Z"/>
      <path class="anim-fix-b" fill="var(--primary)" fill-opacity=".25" stroke="var(--primary)" stroke-width="3" stroke-linejoin="round" d="M50 35 L120 70 L50 105 Z M190 105 L120 70 L190 35 Z"/>`),
  },
  {
    title: 'Search inside',
    text: 'A bounding box throws out the far-away places. The rest are checked against the shape.',
    art: svg(`<path fill="var(--primary)" fill-opacity=".14" stroke="var(--primary)" stroke-width="3" stroke-linejoin="round" d="M60 40 L180 30 L200 90 L110 115 L50 85 Z"/>
      ${[[90, 60], [130, 55], [160, 70], [120, 90], [80, 85]].map(([x, y], i) => `<circle class="anim-dot" style="animation-delay:${i * 80}ms" cx="${x}" cy="${y}" r="5" fill="var(--dim)"/>`).join('')}
      ${[[30, 25], [215, 30], [215, 122], [30, 122], [135, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="var(--dim)"/>`).join('')}`),
  },
];

const SNIPPETS = [
  {
    title: 'Drawing on the map',
    lang: 'JavaScript',
    note: 'Pointer events cover mouse, touch and pen with one code path. While drawing, the map stops panning so the finger draws instead of dragging.',
    code: `el.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
  if (e.target.closest('.leaflet-control')) return;
  e.preventDefault();
  el.setPointerCapture(e.pointerId);
  this.startStroke(at(e), e.pointerId);
});

el.addEventListener('pointermove', (e) => {
  if (this.#stroke?.pointerId === e.pointerId) this.extendStroke(at(e));
});

// On pointerup, finishStroke() thins the points, rejects shapes that are too small,
// and turns the polyline into an L.polygon.`,
  },
  {
    title: 'Closing the ring and making it valid',
    lang: 'C#',
    note: 'The drawing arrives as a list of points. The server closes it, then asks the spatial engine for a valid polygon. SQL geography treats a ring wound the wrong way as everything except your shape, so the smaller of the two readings is the one you drew.',
    code: `public string ValidatePolygonIntersects(ApiGeographyInformation searchParams)
{
    var ring = new List<ApiGeography>();
    foreach (var g in searchParams.Geographies ?? [])
    {
        if (ring.Count == 0 || ring[^1].ToString() != g.ToString())
            ring.Add(g);
    }

    if (ring.Select(g => g.ToString()).Distinct().Count() < 3)
        throw new InvalidShapeException("Draw a larger shape: at least 3 distinct points are needed.");

    if (ring[0].ToString() != ring[^1].ToString())
        ring.Add(ring[0]);

    var bboxWkt = $"POLYGON(({string.Join(" , ", ring)}))";
    return engine.GetValidGeography(bboxWkt);
}

// SqlGeographyEngine
public string GetValidGeography(string area)
{
    var bboxWkt = SqlGeography.STGeomFromText(new SqlChars(area), 4326);

    var g = bboxWkt.MakeValid();
    var g2 = g.ReorientObject();

    var geographyReturn = g.STArea() > g2.STArea() ? g2 : g;
    return geographyReturn.STAsText().ToSqlString().Value;
}`,
  },
  {
    title: 'Searching inside the area',
    lang: 'C#',
    note: 'The bounding box is a cheap first filter. Only the points that pass it are tested against the shape.',
    code: `public IReadOnlyList<Location> ApplyMapPolygon(ApiGeographyInformation @params)
{
    var area = ValidatePolygonIntersects(@params);
    var polygon = engine.BuildMatcher(area);

    var (minLat, minLng, maxLat, maxLng) = BoundsOf(@params);

    return store.All
        .Where(c => c.Latitude >= minLat && c.Latitude <= maxLat &&
                    c.Longitude >= minLng && c.Longitude <= maxLng)
        .Where(c => polygon.Intersects((double)c.Latitude, (double)c.Longitude))
        .ToList();
}`,
  },
  {
    title: 'The same search in the browser',
    lang: 'JavaScript',
    note: 'GitHub Pages cannot run C#, so this page runs the same stages with JSTS, a JavaScript port of the engine behind NetTopologySuite. It splits a crossing outline at its crossings, the way MakeValid() does.',
    code: `const line = gf.createLineString(coords);
const noded = line.union(line.getStartPoint());   // split at every crossing

const polygonizer = new jsts.operation.polygonize.Polygonizer();
polygonizer.add(noded);
const shape = gf.createMultiPolygon(polygonizer.getPolygons().toArray());

const matches = inBox.filter((c) =>
  shape.intersects(gf.createPoint(new jsts.geom.Coordinate(c.longitude, c.latitude))));`,
  },
];

function renderStep({ title, text, art }) {
  const li = document.createElement('li');
  li.className = 'step';
  li.innerHTML = `${art}<h3></h3><p></p>`;
  li.querySelector('h3').textContent = title;
  li.querySelector('p').textContent = text;
  return li;
}

function renderSnippet({ title, lang, note, code }) {
  const d = document.createElement('details');
  d.innerHTML = '<summary><span></span><span class="lang"></span></summary><p class="note"></p><pre><code></code></pre>';
  d.querySelector('summary span').textContent = title;
  d.querySelector('.lang').textContent = lang;
  d.querySelector('.note').textContent = note;
  d.querySelector('code').textContent = code;
  return d;
}

const HERO_LOOP = [[70, 180], [62, 120], [92, 70], [150, 48], [214, 58], [262, 96], [276, 150], [244, 202], [186, 224], [124, 220], [86, 204]];

function heroDots() {
  let seed = 7;
  const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({ length: 58 }, () => [24 + next() * 332, 22 + next() * 236]);
}

function renderHeroArt() {
  const ring = [...HERO_LOOP, HERO_LOOP[0]];
  const d = HERO_LOOP.map(([x, y], k) => `${k ? 'L' : 'M'}${x} ${y}`).join('') + 'Z';
  const roads = [[0, 70, 380, 54], [0, 168, 380, 190], [96, 0, 118, 280], [250, 0, 232, 280]]
    .map(([x1, y1, x2, y2]) => `<path d="M${x1} ${y1} L${x2} ${y2}" class="h-road"/>`).join('');
  const dots = heroDots().map(([x, y], k) => {
    const hit = pointInRing(x, y, ring);
    return `<circle class="${hit ? 'h-hit' : 'h-dot'}" style="--k:${k % 9}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${hit ? 5 : 3.6}"/>`;
  }).join('');
  const el = document.getElementById('hero-art');
  if (!el) return;
  el.innerHTML = `<svg viewBox="0 0 380 280" focusable="false"><rect class="h-bg" width="380" height="280" rx="22"/>${roads}
    <path class="h-fill" d="${d}"/>${dots}<path class="h-loop" pathLength="1" d="${d}"/></svg>`;
}

export function renderSections() {
  renderHeroArt();
  document.getElementById('steps').append(...STEPS.map(renderStep));
  const snippets = document.getElementById('snippets');
  snippets.append(...SNIPPETS.map(renderSnippet));
  snippets.querySelector('details').open = true;
}
