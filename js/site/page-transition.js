// Remember the last project list in this tab only. Personal pages have no project state.
let activePriority = { role: 'all', order: '' };

function routeLink(route, role, chapter, work, order = activePriority.role === role ? activePriority.order : '') {
  return formatRoute(route, { role, order, chapter, work, english });
}

(() => {
  const views = new Map(Array.from(document.querySelectorAll('[data-route]'), view => [view.dataset.route, view]));
  const names = { home: '卢鸿宇｜个人作品集', portfolio: '项目｜卢鸿宇', about: '关于我｜卢鸿宇' };
  const pickers = document.querySelectorAll('.perspectives');
  for (const picker of pickers) {
    picker.innerHTML = Object.entries(perspectives).map(([key, value]) =>
      '<a data-focus="' + key + '">' + value.label + '</a>').join('');
  }

  const hideWechat = initWechat(document.querySelector('.wechat-contact'));
  const manual = document.getElementById('manual-copy');
  const message = document.querySelector('.copy-feedback');
  let timeout;
  manual.addEventListener('click', event => {
    if (event.target === manual) manual.close();
  });

  let current;
  let returnCard;
  history.scrollRestoration = 'manual';
  document.addEventListener('click', async event => {
    const card = event.target.closest('.project-card');
    if (card && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      returnCard = { id: card.dataset.project, role: current.role, order: current.order, y: scrollY, width: innerWidth };
    }
    const link = event.target.closest('.chapter-links a, .project-credits a');
    if (link && link.hash === location.hash) revealChapter(current.chapter);
    if (event.target.closest('.case-kicker a') && !current.chapter) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      views.get('detail').focus({ preventScroll: true });
    }
    const button = event.target.closest('[data-copy]');
    if (!button) return;
    const hash = routeLink(current.route, current.role, button.dataset.copy);
    const local = location.protocol === 'file:';
    const value = local ? hash : location.origin + location.pathname + hash;
    try {
      await navigator.clipboard.writeText(value);
      message.textContent = translate(local ? '已复制链接后缀，请接在网站地址后' : '链接已复制');
      clearTimeout(timeout);
      timeout = setTimeout(() => { message.textContent = ''; }, 2600);
    } catch {
      const input = manual.querySelector('input');
      manual.querySelector('h2').textContent = translate(local ? '复制后缀，接在网站地址后' : '手动复制链接');
      input.value = value;
      manual.showModal();
      input.select();
    }
  });

  function revealChapter(chapter) {
    const section = [...document.querySelectorAll('.report-section')].find(s => s.dataset.chapter === chapter);
    if (!section) return;
    // Resolve by current label, so updated reports never reuse an obsolete row number.
    const credit = [...document.querySelectorAll('.project-credits a')].find(a => a.hash === location.hash);
    const entry = credit && section.querySelector('.report-body').children[credit.dataset.entry];
    if (entry) {
      if (!entry.hasAttribute('tabindex')) entry.tabIndex = -1;
      entry.focus({ preventScroll: true });
      entry.scrollIntoView({ block: 'center', behavior: 'instant' });
      return;
    }
    section.focus({ preventScroll: true });
    section.scrollIntoView({ behavior: 'instant' });
  }

  function markChapter(chapter) {
    for (const link of document.querySelectorAll('.chapter-links a')) {
      if (link.dataset.target === chapter) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function restoreCard() {
    const card = [...document.querySelectorAll('.project-card')].find(c => c.dataset.project === returnCard.id);
    if (!card) return;
    card.focus({ preventScroll: true });
    if (innerWidth === returnCard.width) window.scrollTo({ top: returnCard.y, behavior: 'instant' });
    else card.scrollIntoView({ block: 'center', behavior: 'instant' });
  }

  let featured;
  function renderFeatured() {
    featured ??= recommendations(projects, 'all').slice(0, 2);
    document.querySelector('.featured-projects').replaceChildren(...featured.map(item => {
      const link = document.createElement('a');
      link.href = formatRoute('project-' + item.id, { english });
      link.textContent = item.name + ' ↗';
      return link;
    }));
  }

  function renderProjects(target, { project, route, role, order, chapter, list }) {
    activePriority = { role, order };
    if (project) {
      renderDetail(project, role, list);
      markChapter(chapter);
      target.querySelector('.detail-toolbar .back-button').href = routeLink('portfolio', role);
    } else {
      target.querySelector('.portfolio-heading p:last-child').textContent =
        list.length + ' 个项目 · ' + perspectives[role].intro;
      const reset = target.querySelector('.job-reset');
      reset.hidden = !order;
      reset.href = formatRoute('portfolio', { role, english });
      renderCards(list, role);
    }
    for (const link of target.querySelectorAll('[data-focus]')) {
      const focus = link.dataset.focus;
      link.hidden = Boolean(project && focus !== 'all' && !project.roles.includes(focus));
      link.href = routeLink(route, focus);
      if (focus === role) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }

  function updateNavigation(page) {
    const destinations = {
      home: formatRoute('', { english }),
      about: formatRoute('about', { english }),
      portfolio: formatRoute('portfolio', { ...activePriority, english })
    };
    document.querySelector('.brand').href = destinations.home;
    document.querySelector('.hero-actions .primary-action').href = destinations.portfolio;
    document.querySelector('.hero-actions .text-action').href = destinations.about;
    for (const link of document.querySelectorAll('[data-direction]')) {
      link.href = formatRoute('portfolio', { role: link.dataset.direction, english });
    }
    for (const link of document.querySelectorAll('[data-nav]')) {
      link.href = destinations[link.dataset.nav];
      const active = link.dataset.nav === (page === 'detail' ? 'portfolio' : page);
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  let navigation = 0;
  async function renderRoute() {
    const token = ++navigation;
    const previous = current;
    message.textContent = '';
    const next = resolveRoute(location.hash, projects, recommendations, prioritizeProjects);
    const { page, route, role, project, order, chapter, english: wantsEnglish } = next;
    if (wantsEnglish && !window.portfolioEnglish) await loadEnglish();
    if (token !== navigation) return;
    english = wantsEnglish && Boolean(window.portfolioEnglish);
    const canonical = formatRoute(route, next);
    if (location.hash && location.hash !== canonical) history.replaceState(history.state, '', canonical);
    current = { page, route, role, chapter, order, english };
    if (manual.open) manual.close();
    hideWechat();
    if (previous?.route === route && previous.role === role && previous.order === order && previous.english === english && wantsEnglish === english) {
      markChapter(chapter);
      if (chapter) revealChapter(chapter);
      else if (previous.chapter) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        views.get(page).focus({ preventScroll: true });
      }
      return;
    }
    document.querySelectorAll('[data-practice] audio, [data-practice] video').forEach(media => media.pause());
    document.querySelector('.gallery-viewer[open]')?.close();
    const target = views.get(page);
    for (const view of views.values()) {
      view.hidden = view !== target;
      view.classList.toggle('is-active', view === target);
      view.setAttribute('aria-hidden', String(view !== target));
    }
    if (page === 'portfolio' || page === 'detail') renderProjects(target, next);
    if (page === 'about') renderFeatured();
    updateNavigation(page);
    localize(target, wantsEnglish && !english);
    const heading = english
      ? (project ? translate(project.name) : { home: 'Portfolio', portfolio: 'Projects', about: 'About' }[page]) + ' | Hongyu Lu'
      : project ? project.name + '｜卢鸿宇作品集' : names[page];
    document.title = heading + (role && role !== 'all' ? ' · ' + translate(perspectives[role].label) : '');
    document.querySelector('.print-heading').textContent = document.title + '   /   portfolio-9c6.pages.dev';
    document.body.classList.toggle('fixed-page', page === 'home');
    if (chapter) {
      revealChapter(chapter);
    } else if (page === 'portfolio' && previous?.page === 'detail' && returnCard?.role === role && returnCard.order === order) {
      restoreCard();
    } else if (previous?.route !== route || previous?.chapter || previous?.order !== order) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (previous !== undefined) target.focus({ preventScroll: true });
    }
    if (!project || previous?.role !== role) returnCard = null;
  }

  window.addEventListener('hashchange', renderRoute);
  renderRoute();
  document.body.classList.add('page-ready');
})();
