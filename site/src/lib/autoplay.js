export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A loop around downtown and East Austin: a handful of control points, smoothed and wobbled so it looks like a hand did it.
const LOOP = [
  [30.2905, -97.7480], [30.2930, -97.7280], [30.2860, -97.7060], [30.2700, -97.6990],
  [30.2530, -97.7060], [30.2490, -97.7270], [30.2540, -97.7470], [30.2680, -97.7560], [30.2820, -97.7570],
];

function catmullRom(points, perSegment) {
  const p = [points[0], ...points, points[points.length - 1]];
  const out = [];
  for (let i = 1; i < p.length - 2; i++) {
    for (let s = 0; s < perSegment; s++) {
      const t = s / perSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (
        2 * p[i][k] + (-p[i - 1][k] + p[i + 1][k]) * t +
        (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t2 +
        (-p[i - 1][k] + 3 * p[i][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t3)));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export function loopPath() {
  return catmullRom(LOOP, 14).map(([lat, lng], i) => [
    lat + Math.sin(i * 0.9) * 0.00035,
    lng + Math.cos(i * 0.7) * 0.00045,
  ]);
}

export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

// Runs fn(progress 0..1) every frame for `ms`, and stops early when the signal aborts.
function frames(ms, fn, signal) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const tick = (now) => {
      if (signal.aborted) return resolve();
      const t = Math.min(1, (now - t0) / ms);
      fn(t);
      if (t < 1) requestAnimationFrame(tick); else resolve();
    };
    requestAnimationFrame(tick);
  });
}

export const sleep = (ms, signal) => new Promise((resolve) => {
  const id = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(id); resolve(); }, { once: true });
});

export const leafletGeo = (map) => ({
  latLng: (lat, lng) => L.latLng(lat, lng),
  toPoint: (p) => map.latLngToContainerPoint(p),
  async fit(path, { top, reduced }, signal) {
    map.fitBounds(L.latLngBounds(path), { paddingTopLeft: [24, top], paddingBottomRight: [24, 24], animate: !reduced });
    if (!reduced) await Promise.race([new Promise((r) => map.once('moveend', r)), sleep(1200, signal)]);
  },
});

// Plays the drawing for you: the pointer glides in, draws the loop through the same
// MapDrawing code a real stroke uses, then presses Apply.
export class Autoplay {
  #abort = null;

  constructor({ geo, drawing, ghost, root, ui }) {
    Object.assign(this, { geo, drawing, ghost, root, ui });
  }

  get running() { return this.#abort !== null; }

  stop() { this.#abort?.abort(); }

  async run() {
    if (this.running) return;
    this.#abort = new AbortController();
    const { signal } = this.#abort;
    const { geo, drawing, ghost, root, ui } = this;

    ui.resetAll();
    ui.setDrawMode(true);
    root.classList.add('autoplaying');
    ui.setPlaying(true);

    try {
      const path = loopPath().map(([lat, lng]) => geo.latLng(lat, lng));
      const narrow = matchMedia('(max-width: 860px)').matches;
      const reduced = prefersReducedMotion();
      await geo.fit(path, { top: narrow ? 120 : 40, reduced }, signal);
      if (signal.aborted) return;

      if (reduced) {
        drawing.commitPath(path);
        await ui.apply();
        ui.say('Here is the result. Turn on Draw to try your own.');
        return;
      }

      const at = (latlng) => geo.toPoint(latlng);
      const place = (pt) => { ghost.style.transform = `translate(${pt.x}px, ${pt.y}px)`; };
      const start = at(path[0]);

      ghost.classList.add('on');
      await frames(650, (t) => {
        const k = 1 - easeInOut(t);
        place({ x: start.x + 120 * k, y: start.y + 90 * k });
      }, signal);
      if (signal.aborted) return;

      drawing.startStroke(path[0]);
      let drawn = 1;
      await frames(3200, (t) => {
        const upTo = Math.max(1, Math.floor(easeInOut(t) * (path.length - 1)) + 1);
        while (drawn < upTo) drawing.extendStroke(path[drawn++]);
        place(at(path[upTo - 1]));
      }, signal);
      if (signal.aborted) return;
      drawing.finishStroke();

      await sleep(450, signal);
      if (signal.aborted) return;

      const apply = ui.applyButton.getBoundingClientRect();
      const wrap = root.querySelector('.map-wrap').getBoundingClientRect();
      const target = { x: apply.left - wrap.left + apply.width / 2, y: apply.top - wrap.top + apply.height / 2 };
      const from = at(path[path.length - 1]);
      await frames(650, (t) => {
        const k = easeInOut(t);
        place({ x: from.x + (target.x - from.x) * k, y: from.y + (target.y - from.y) * k });
      }, signal);
      if (signal.aborted) return;

      ui.pressApply();
      await sleep(180, signal);
      await ui.apply();
      await sleep(500, signal);
      ui.say('That is the whole idea. Turn on Draw to try your own.');
    } finally {
      ghost.classList.remove('on');
      root.classList.remove('autoplaying');
      drawing.cancelStroke();
      ui.setDrawMode(false);
      ui.setPlaying(false);
      this.#abort = null;
    }
  }
}
