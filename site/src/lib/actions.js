const ACTIONS = [
  { id: 'draw', label: 'Draw', icon: 'i-pencil', cls: 'act-draw', toggle: true },
  { id: 'apply', label: 'Apply', icon: 'i-check' },
  { id: 'redraw', label: 'Redraw', icon: 'i-redo' },
  { id: 'clear', label: 'Clear', icon: 'i-x' },
];

function renderAction({ id, label, icon, cls = '', toggle }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = `act-${id}`;
  b.className = `act ${cls}`.trim();
  if (toggle) { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', 'false'); }
  b.innerHTML = `<svg width="20" height="20" aria-hidden="true"><use href="#${icon}"/></svg><span>${label}</span>`;
  return b;
}

export function mountActions(container) {
  const buttons = Object.fromEntries(ACTIONS.map((a) => [a.id, renderAction(a)]));
  container.append(...Object.values(buttons));
  return buttons;
}
