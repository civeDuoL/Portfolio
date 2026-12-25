const perspectives = {
  all: { label: '综合', intro: '音乐算法、产品设计与软件开发' },
  algorithm: {
    label: '算法研究', intro: '模型训练、实验对照与评估结果',
    about: '我关注机器如何听懂音乐，研究钢琴起音识别、实时跟谱和音乐信息检索。评估时，我会对照不同录音条件，分别检查准确率、误报和响应延迟。',
    title: '理解琴声，<br>验证算法。',
    lead: '我研究音乐信息检索与实时音频分析，<br>关注模型在混响、噪声和延迟约束下的表现。'
  },
  product: {
    label: '产品设计', intro: '用户需求、交互流程与产品设计决策',
    about: '我从实际操作中的困难出发设计功能。比如练琴者看到错误报告后，怎样直接回到出错的小节？我把报告、选段和重练连成了一条操作路径。',
    title: '从使用场景出发，<br>设计产品体验。',
    lead: '我从练琴、找歌与日常规划中的具体问题出发，<br>设计交互流程，把产品想法做成可体验的原型。'
  },
  development: {
    label: '软件开发', intro: '技术实现、工程验证与软件交付',
    about: '我开发桌面软件和实时音频应用，做过本地数据管理、跨进程音频处理与 Windows 打包发布，关注软件在真实设备上的运行表现。',
    title: '构建应用，<br>让技术落地。',
    lead: '我开发桌面应用和实时音频系统，<br>从数据处理、界面交互到打包发布。'
  }
};

let activePriority;
function routeLink(route, role, chapter, work, order = activePriority?.role === role ? activePriority.order : '') {
  const params = new URLSearchParams();
  if (role !== 'all') params.set('focus', role);
  if (order) params.set('pick', order);
  if (chapter) params.set('chapter', chapter);
  if (work) params.set('work', work);
  if (english) params.set('lang', 'en');
  return '#/' + route + (params.size ? '?' + params : '');
}

(() => {
  const views = new Map(Array.from(document.querySelectorAll('[data-route]'), view => [view.dataset.route, view]));
  const home = document.querySelector('#home-title');
  const lead = document.querySelector('.hero-intro');
  const about = document.querySelector('.about-content h1');
  const bio = document.querySelector('.about-lead span');
  const defaults = { title: home.innerHTML, lead: lead.innerHTML, about: about.innerHTML, bio: bio.textContent };
  const names = { home: '卢鸿宇｜个人作品集', portfolio: '项目｜卢鸿宇', about: '关于我｜卢鸿宇' };
  const pickers = document.querySelectorAll('.perspectives');
  for (const picker of pickers) {
    picker.innerHTML = Object.entries(perspectives).map(([key, value]) =>
      '<a data-focus="' + key + '">' + value.label + '</a>').join('');
  }

  const contact = document.querySelector('.wechat-contact');
  const trigger = contact.querySelector('button');
  const wechat = document.getElementById('wechat');
  function showWechat(visible) {
    wechat.hidden = !visible;
    trigger.setAttribute('aria-expanded', String(visible));
    if (!visible) return;
    const box = contact.getBoundingClientRect();
    const width = wechat.offsetWidth;
    const center = box.left + (box.width - width) / 2;
    const left = Math.min(center, document.documentElement.clientWidth - width - 12);
    wechat.style.left = (Math.max(12, left) - box.left) + 'px';
    const header = document.querySelector('.site-header').offsetHeight;
    wechat.classList.toggle('below', box.top - header < wechat.offsetHeight && innerHeight - box.bottom > box.top - header);
  }
  contact.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showWechat(true);
  });
  contact.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') showWechat(false);
  });
  trigger.onclick = event => showWechat(event.pointerType === 'mouse' || wechat.hidden);
  trigger.onblur = () => showWechat(false);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !wechat.hidden) showWechat(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!wechat.hidden && !contact.contains(event.target)) showWechat(false);
  });
  window.addEventListener('resize', () => { if (!wechat.hidden) showWechat(true); });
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

  let navigation = 0;
  async function renderRoute() {
    const token = ++navigation;
    const previous = current;
    message.textContent = '';
    const [path, query] = location.hash.slice(1).replace(/^\//, '').split('?');
    let route = path.replace(/\/$/, '');
    try { route = decodeURIComponent(route); } catch { route = ''; }
    const params = new URLSearchParams(query);
    const wantsEnglish = params.get('lang') === 'en';
    if (wantsEnglish && !window.portfolioEnglish) await loadEnglish();
    if (token !== navigation) return;
    english = wantsEnglish && Boolean(window.portfolioEnglish);
    const requested = params.get('focus');
    let role = Object.hasOwn(perspectives, requested) ? requested : 'all';
    let list = recommendations(projects, role);
    let project = list.find(p => route === 'project-' + p.id);
    // Previously shared links may ask for a direction this project no longer covers.
    const fallback = !project && role !== 'all' && projects.some(p => route === 'project-' + p.id);
    if (fallback) {
      role = 'all';
      list = recommendations(projects, role);
      project = list.find(p => route === 'project-' + p.id);
    }
    const priority = prioritizeProjects(list, fallback ? '' : params.get('pick'));
    const { order } = priority;
    list = priority.list;
    activePriority = { role, order };
    const mode = perspectives[role];
    const page = project ? 'detail' : ['portfolio', 'about'].includes(route) ? route : 'home';
    if (page === 'home') route = '';
    const chapter = project?.sections.find(s => s.chapter === params.get('chapter'))?.chapter;
    if (fallback || (params.has('pick') && (!order || order !== params.get('pick')))) {
      history.replaceState(history.state, '', routeLink(route, role, chapter));
    }
    current = { page, route, role, chapter, order, english };
    if (manual.open) manual.close();
    if (!wechat.hidden) showWechat(false);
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
    home.innerHTML = mode.title || defaults.title;
    lead.innerHTML = mode.lead || defaults.lead;
    about.innerHTML = mode.title || defaults.about;
    bio.textContent = mode.about || defaults.bio;
    for (const link of document.querySelectorAll('[data-direction]')) {
      link.href = routeLink('portfolio', link.dataset.direction);
      if (link.dataset.direction === role) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    document.querySelector('.featured-projects').replaceChildren(...list.slice(0, 2).map(item => {
      const link = document.createElement('a');
      link.href = routeLink('project-' + item.id, role);
      link.textContent = item.name + ' ↗';
      return link;
    }));
    document.querySelector('.portfolio-heading p:last-child').textContent = list.length + ' 个项目 · ' + mode.intro;
    if (project) {
      renderDetail(project, role, list);
      markChapter(chapter);
    }
    if (page === 'portfolio') {
      const reset = document.querySelector('.job-reset');
      reset.hidden = !order;
      reset.href = routeLink('portfolio', role, null, null, '');
      renderCards(list, role);
    }
    document.querySelectorAll('.brand, [data-nav], .hero-actions a, .detail-toolbar .back-button').forEach(link => {
      link.href = routeLink(link.getAttribute('href').slice(2).split('?')[0], role);
    });
    for (const link of document.querySelectorAll('[data-focus]')) {
      link.hidden = Boolean(project && link.closest('.detail-toolbar') &&
        link.dataset.focus !== 'all' && !project.roles.includes(link.dataset.focus));
      link.href = routeLink(route, link.dataset.focus);
      if (link.dataset.focus === role) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    for (const link of document.querySelectorAll('[data-nav]')) {
      const active = link.dataset.nav === (project ? 'portfolio' : page);
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    localize(target, wantsEnglish && !english);
    const heading = english
      ? (project ? translate(project.name) : { home: 'Portfolio', portfolio: 'Projects', about: 'About' }[page]) + ' | Hongyu Lu'
      : project ? project.name + '｜卢鸿宇作品集' : names[page];
    document.title = heading + (role === 'all' ? '' : ' · ' + translate(mode.label));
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
