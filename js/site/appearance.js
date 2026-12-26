// Apply the saved color before the stylesheet paints. With no override, follow the OS.
(() => {
  const media = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const key = 'portfolio-theme';
  let choice;
  try { choice = localStorage.getItem(key); } catch {}
  function update() {
    const dark = choice === 'dark' || (choice !== 'light' && media.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#151524' : '#f8f7fc';
    document.getElementById('theme')?.setAttribute('aria-pressed', String(dark));
  }
  update();
  media.addEventListener('change', update);
  document.addEventListener('DOMContentLoaded', () => {
    update();
    document.getElementById('theme').onclick = () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, choice); } catch {}
      update();
    };
    document.getElementById('print').onclick = () => window.print();
  });
})();
