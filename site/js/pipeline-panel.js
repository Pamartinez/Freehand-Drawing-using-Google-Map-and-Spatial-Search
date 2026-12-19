const W = 240;
const H = 150;
const PAD = 12;

const IDLE_STEPS = [
  ['Stroke captured', 'Your pointer moves become points.'],
  ['Ring closed', 'The last point joins the first, as WKT.'],
  ['Ring direction', 'Clockwise or counter-clockwise.'],
  ['Made valid', 'A crossing outline is split into pieces.'],
  ['Bounding box', 'A cheap first cut of the listings.'],
  ['Inside the shape', 'Each survivor is tested for real.'],
];

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n) => n.toFixed(1);
const ringBounds = (ring) => ring.reduce((b, [x, y]) => ({
  minX: Math.min(b.minX, x), maxX: Math.max(b.maxX, x), minY: Math.min(b.minY, y), maxY: Math.max(b.maxY, y),
}), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });

// Maps lng/lat into the thumbnail, keeping the shape's real proportions.
function makeView(ring, margin) {
  const b = ringBounds(ring);
  const kx = Math.cos(((b.minY + b.maxY) / 2) * (Math.PI / 180));
  const w = Math.max((b.maxX - b.minX) * kx, 1e-9);
  const h = Math.max(b.maxY - b.minY, 1e-9);
  const spanW = w * (1 + margin * 2);
  const spanH = h * (1 + margin * 2);
  const scale = Math.min((W - PAD * 2) / spanW, (H - PAD * 2) / spanH);
  const ox = (W - w * scale) / 2;
  const oy = (H - h * scale) / 2;
  const to = ([x, y]) => [ox + (x - b.minX) * kx * scale, H - oy - (y - b.minY) * scale];
  const inside = ([px, py]) => {
    const [sx, sy] = to([px, py]);
    return sx >= 2 && sx <= W - 2 && sy >= 2 && sy <= H - 2;
  };
  return { to, inside };
}

const path = (pts, view, close) =>
  pts.map((p, i) => `${i ? 'L' : 'M'}${view.to(p).map(fmt).join(' ')}`).join('') + (close ? 'Z' : '');

const dots = (pts, view, r, cls) =>
  pts.filter(view.inside).map((p, i) => {
    const [x, y] = view.to(p);
    return `<circle class="${cls}" style="--d:${Math.min(i, 40) * 14}ms" cx="${fmt(x)}" cy="${fmt(y)}" r="${r}"/>`;
  }).join('');

function artSvg(art) {
  const near = art.kind === 'box' || art.kind === 'inside';
  const view = makeView(art.kind === 'line' ? art.pts : art.ring, near ? 0.28 : 0.08);
  let body = '';
  switch (art.kind) {
    case 'line':
      body = `<path class="t-stroke t-draw" pathLength="1" d="${path(art.pts, view, false)}"/>`;
      break;
    case 'ring': {
      const d = path(art.ring, view, true);
      body = `<path class="t-shape" d="${d}"/>`;
      if (art.travel && !reduceMotion()) {
        body += `<circle class="t-dot" r="4"><animateMotion dur="3s" repeatCount="indefinite" path="${d}"/></circle>`;
      } else if (art.travel) {
        const [x, y] = view.to(art.ring[0]);
        body += `<circle class="t-dot" r="4" cx="${fmt(x)}" cy="${fmt(y)}"/>`;
      }
      break;
    }
    case 'pieces':
      body = art.fixed
        ? `<path class="t-ghost" d="${path(art.ring, view, true)}"/>` + art.pieces.map((p, i) => `<path class="t-piece p${i % 4}" d="${path(p, view, true)}"/>`).join('')
        : `<path class="t-shape ok" d="${path(art.ring, view, true)}"/>`;
      break;
    case 'box': {
      const [x0, y0] = view.to([art.box.minLng, art.box.maxLat]);
      const [x1, y1] = view.to([art.box.maxLng, art.box.minLat]);
      body = `<path class="t-ghost" d="${path(art.ring, view, true)}"/>`
        + `<rect class="t-box" x="${fmt(x0)}" y="${fmt(y0)}" width="${fmt(x1 - x0)}" height="${fmt(y1 - y0)}" rx="3"/>`
        + dots(art.others, view, 2.2, 't-far') + dots(art.kept, view, 3, 't-kept');
      break;
    }
    case 'inside':
      body = art.pieces.map((p) => `<path class="t-shape" d="${path(p, view, true)}"/>`).join('')
        + dots(art.kept, view, 2.6, 't-far') + dots(art.hits, view, 3.4, 't-hit');
      break;
  }
  return `<svg class="thumb" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${body}</svg>`;
}

function renderStep(step, i) {
  const li = document.createElement('li');
  li.className = 'pstep';
  li.style.setProperty('--i', i);
  li.innerHTML = `<div class="pstep-art"></div>
    <div class="pstep-head"><span class="pstep-n"></span><h3></h3><span class="pstep-time" hidden></span></div>
    <p class="pstep-value"></p><p class="pstep-text"></p>`;
  li.querySelector('.pstep-art').innerHTML = step.art ? artSvg(step.art) : '';
  li.querySelector('.pstep-n').textContent = i + 1;
  li.querySelector('h3').textContent = step.title;
  li.querySelector('.pstep-value').textContent = step.value;
  li.querySelector('.pstep-text').textContent = step.text;
  if (step.time != null) {
    const t = li.querySelector('.pstep-time');
    t.textContent = `${step.time} ms`;
    t.hidden = false;
  }
  if (step.chip) {
    const c = document.createElement('span');
    c.className = 'pstep-chip';
    c.textContent = step.chip;
    li.querySelector('.pstep-value').append(c);
  }
  if (step.code) {
    const pre = document.createElement('pre');
    pre.className = 'pstep-code';
    pre.textContent = step.code;
    li.append(pre);
  }
  return li;
}

function renderIdle([title, text], i) {
  const li = document.createElement('li');
  li.className = 'pstep idle';
  li.innerHTML = '<div class="pstep-head"><span class="pstep-n"></span><h3></h3></div><p class="pstep-text"></p>';
  li.querySelector('.pstep-n').textContent = i + 1;
  li.querySelector('h3').textContent = title;
  li.querySelector('.pstep-text').textContent = text;
  return li;
}

// The "what just happened" band: six stages in the browser, two when the C# server answers.
export class PipelinePanel {
  constructor({ list, summary, via }) {
    Object.assign(this, { list, summaryEl: summary, viaEl: via });
    this.reset();
  }

  reset() {
    this.list.classList.remove('live');
    this.list.replaceChildren(...IDLE_STEPS.map(renderIdle));
    this.summaryEl.textContent = 'Draw a shape and press Apply. Each stage of the search shows up here, with a picture of your actual shape.';
    this.viaEl.hidden = true;
  }

  show({ steps, via, matches, total, totalMs }) {
    if (!steps?.length) return this.reset();
    this.list.classList.add('live');
    this.list.replaceChildren(...steps.map(renderStep));
    const time = totalMs != null ? ` in ${totalMs} ms` : '';
    this.summaryEl.textContent = `${matches} of ${total} listings are inside your shape${time}.`;
    this.viaEl.textContent = `Searched ${via}.`;
    this.viaEl.hidden = false;
  }
}
