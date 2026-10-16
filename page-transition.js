(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const showPage = () => {
    document.body.classList.remove('page-exit');
    requestAnimationFrame(() => document.body.classList.add('page-ready'));
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showPage, { once: true });
  } else {
    showPage();
  }

  window.addEventListener('pageshow', showPage);

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || reduceMotion.matches) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target === '_blank' || link.hasAttribute('download')) return;

    const destination = new URL(link.href, window.location.href);
    if (destination.origin !== window.location.origin) return;
    if (destination.pathname === window.location.pathname && destination.hash) return;

    event.preventDefault();
    document.body.classList.add('page-exit');
    window.setTimeout(() => {
      window.location.href = destination.href;
    }, 240);
  });
})();
