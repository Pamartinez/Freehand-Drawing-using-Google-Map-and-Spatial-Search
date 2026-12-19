export function initTheme() {
  const btn = document.getElementById('theme-toggle');
  const paint = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  };
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* private mode */ }
    paint();
    document.dispatchEvent(new Event('themechange'));
  });
  paint();
}
