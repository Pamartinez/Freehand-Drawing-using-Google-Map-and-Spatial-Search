const STATES = ['peek', 'half', 'full'];
const isSheet = () => matchMedia('(max-width: 860px)').matches;

const money = (k) => `$${k.toLocaleString('en-US')}K`;

function renderCard(loc, i, onSelect) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'card';
  btn.dataset.id = loc.id;
  btn.style.setProperty('--i', Math.min(i, 12));
  btn.innerHTML = '<span class="card-name"></span><span class="card-meta"></span><span class="card-price"></span>';
  btn.children[0].textContent = loc.name;
  btn.children[1].textContent = `${loc.area} · ${loc.beds} bd`;
  btn.children[2].textContent = money(loc.priceK);
  btn.addEventListener('click', () => onSelect(loc));
  li.append(btn);
  return li;
}

// The list of matches. On wide screens it is a column beside the map; on phones it is a
// bottom sheet with three heights that you can drag or tap between.
export class ResultsPanel {
  constructor({ sheet, handle, title, list, empty, via, onSelect }) {
    Object.assign(this, { sheet, handle, titleEl: title, list, emptyEl: empty, viaEl: via, onSelect });
    this.state = 'peek';
    this.handle.addEventListener('click', () => {
      if (this.moved || !isSheet()) return;
      this.setState(this.state === 'peek' ? 'half' : 'peek');
    });
    this.#enableDrag();
    this.reset();
  }

  reset() {
    this.list.replaceChildren();
    this.titleEl.textContent = 'Results';
    this.emptyEl.textContent = "Draw an area and press Apply to list what's inside.";
    this.emptyEl.hidden = false;
    this.viaEl.hidden = true;
    this.setState('peek');
  }

  show(matches, via) {
    const sorted = [...matches].sort((a, b) => a.priceK - b.priceK);
    this.list.replaceChildren(...sorted.map((m, i) => renderCard(m, i, this.onSelect)));
    this.titleEl.textContent = matches.length === 1 ? '1 listing inside your shape' : `${matches.length} listings inside your shape`;
    this.emptyEl.textContent = 'Nothing inside that shape. Try a bigger loop.';
    this.emptyEl.hidden = matches.length > 0;
    this.viaEl.textContent = `Searched ${via}. `;
    const steps = document.createElement('a');
    steps.href = '#pipeline';
    steps.textContent = 'See the steps';
    this.viaEl.append(steps);
    this.viaEl.hidden = false;
    this.setState(matches.length ? 'half' : 'peek');
    this.sheet.querySelector('.sheet-body').scrollTop = 0;
  }

  mark(id) {
    for (const el of this.list.querySelectorAll('.card')) {
      const on = Number(el.dataset.id) === id;
      if (on) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
      if (on) el.scrollIntoView({ block: 'nearest' });
    }
  }

  setState(state) {
    this.state = state;
    this.sheet.dataset.state = state;
    this.handle.setAttribute('aria-expanded', String(state !== 'peek'));
  }

  #enableDrag() {
    let start = null;
    const offsets = () => {
      const h = this.sheet.offsetHeight;
      const peek = parseFloat(getComputedStyle(this.sheet).getPropertyValue('--peek')) || 76;
      return { peek: h - peek, half: h * 0.5, full: 0 };
    };

    this.handle.addEventListener('pointerdown', (e) => {
      if (!isSheet() || !e.isPrimary) return;
      this.moved = false;
      start = { y: e.clientY, from: offsets()[this.state], t: performance.now() };
      this.handle.setPointerCapture(e.pointerId);
      this.sheet.classList.add('dragging');
    });

    this.handle.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dy = e.clientY - start.y;
      if (Math.abs(dy) > 6) this.moved = true;
      const o = offsets();
      const y = Math.min(o.peek, Math.max(0, start.from + dy));
      this.sheet.style.transform = `translateY(${y}px)`;
    });

    const end = (e) => {
      if (!start) return;
      const o = offsets();
      const dy = e.clientY - start.y;
      const velocity = dy / Math.max(1, performance.now() - start.t);
      const projected = start.from + dy + velocity * 120;
      const nearest = STATES.reduce((a, b) => (Math.abs(o[a] - projected) < Math.abs(o[b] - projected) ? a : b));
      start = null;
      this.sheet.classList.remove('dragging');
      this.sheet.style.transform = '';
      if (this.moved) this.setState(nearest);
      setTimeout(() => { this.moved = false; });
    };
    this.handle.addEventListener('pointerup', end);
    this.handle.addEventListener('pointercancel', end);
  }
}
