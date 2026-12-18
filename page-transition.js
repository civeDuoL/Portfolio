(() => {
  const views = new Map(
    Array.from(document.querySelectorAll('[data-route]')).map((view) => [view.dataset.route, view])
  );

  const routeMeta = {
    home: { title: '卢鸿宇｜个人作品集', nav: 'home' },
    portfolio: { title: '项目｜卢鸿宇', nav: 'portfolio' },
    about: { title: '关于我｜卢鸿宇', nav: 'about' },
    'project-pianote': { title: 'Pianote｜卢鸿宇作品集', nav: 'portfolio' },
    'project-pocket-practice': { title: 'ScoreTandem｜卢鸿宇作品集', nav: 'portfolio' },
    'project-amt': { title: '低延迟钢琴自动转录｜卢鸿宇作品集', nav: 'portfolio' },
    'project-mir-agent': { title: 'MIR-Agent｜卢鸿宇作品集', nav: 'portfolio' },
    'project-musicsearch': { title: 'MusicSearch｜卢鸿宇作品集', nav: 'portfolio' },
    'project-bbhf': { title: '幸福肥拜拜｜卢鸿宇作品集', nav: 'portfolio' },
    'project-rizhi': { title: '日织｜卢鸿宇作品集', nav: 'portfolio' },
  };

  const navLinks = Array.from(document.querySelectorAll('[data-nav]'));
  let currentRoute = null;
  let previousRoute = null;

  const readRoute = () => {
    const route = window.location.hash.replace(/^#\/?/, '').replace(/\/$/, '');
    return views.has(route) ? route : 'home';
  };

  const renderRoute = ({ moveFocus = true } = {}) => {
    const route = readRoute();
    const targetView = views.get(route);
    const meta = routeMeta[route];

    if (currentRoute !== route) {
      previousRoute = currentRoute;
      currentRoute = route;
    }

    views.forEach((view, viewRoute) => {
      const isActive = viewRoute === route;
      view.hidden = !isActive;
      view.classList.toggle('is-active', isActive);
      view.setAttribute('aria-hidden', String(!isActive));
    });

    navLinks.forEach((link) => {
      const isActive = link.dataset.nav === meta.nav;
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    document.title = meta.title;
    document.body.classList.toggle('fixed-page', route === 'home');
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });

    if (moveFocus) targetView.focus({ preventScroll: true });
  };

  document.querySelectorAll('[data-back]').forEach((button) => {
    button.addEventListener('click', () => {
      if (previousRoute && previousRoute !== currentRoute) {
        window.history.back();
        return;
      }
      window.location.hash = '/portfolio';
    });
  });

  window.addEventListener('hashchange', () => renderRoute());
  renderRoute({ moveFocus: false });
  document.body.classList.add('page-ready');
})();
