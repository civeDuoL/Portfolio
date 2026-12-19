const perspectives = {
  all: { label: '综合', intro: '从音乐算法到产品设计与软件开发，按综合表现展示全部项目。' },
  algorithm: {
    label: '算法研究', intro: '优先展示模型训练、实验对照和评估结果。',
    title: '理解琴声，<br>验证算法。',
    lead: '我研究音乐信息检索与实时音频分析，<br>关注模型在混响、噪声和延迟约束下的表现。'
  },
  product: {
    label: '产品设计', intro: '优先展示用户需求、交互流程和产品设计决策。',
    title: '从使用场景出发，<br>设计产品体验。',
    lead: '我从练琴、找歌与日常规划中的具体问题出发，<br>设计交互流程，把产品想法做成可体验的原型。'
  },
  development: {
    label: '软件开发', intro: '优先展示技术实现、工程验证与软件交付。',
    title: '构建应用，<br>让技术落地。',
    lead: '我开发桌面应用和实时音频系统，<br>从数据处理、界面交互到打包发布。'
  }
};

function routeLink(route, role) {
  return '#/' + route + (role === 'all' ? '' : '?focus=' + role);
}

(() => {
  const views = new Map(Array.from(document.querySelectorAll('[data-route]'), view => [view.dataset.route, view]));
  const home = document.querySelector('#home-title');
  const lead = document.querySelector('.hero-intro');
  const about = document.querySelector('.about-content h1');
  const defaults = { title: home.innerHTML, lead: lead.innerHTML, about: about.innerHTML };
  const names = { home: '卢鸿宇｜个人作品集', portfolio: '项目｜卢鸿宇', about: '关于我｜卢鸿宇' };
  const pickers = document.querySelectorAll('.perspectives');
  for (const picker of pickers) {
    picker.innerHTML = Object.entries(perspectives).map(([key, value]) =>
      '<a data-focus="' + key + '">' + value.label + '</a>').join('');
  }

  let previous;
  function renderRoute() {
    const [path, query] = location.hash.slice(1).replace(/^\//, '').split('?');
    let route = path.replace(/\/$/, '');
    try { route = decodeURIComponent(route); } catch { route = ''; }
    const requested = new URLSearchParams(query).get('focus');
    const role = Object.hasOwn(perspectives, requested) ? requested : 'all';
    const mode = perspectives[role];
    const list = recommendations(projects, role);
    const project = list.find(p => route === 'project-' + p.id);
    const page = project ? 'detail' : ['portfolio', 'about'].includes(route) ? route : 'home';
    if (page === 'home') route = '';
    const target = views.get(page);
    for (const view of views.values()) {
      view.hidden = view !== target;
      view.classList.toggle('is-active', view === target);
      view.setAttribute('aria-hidden', String(view !== target));
    }
    home.innerHTML = mode.title || defaults.title;
    lead.innerHTML = mode.lead || defaults.lead;
    about.innerHTML = mode.title || defaults.about;
    document.querySelector('.portfolio-heading p:last-child').textContent = mode.intro;
    if (project) renderDetail(project, role);
    if (page === 'portfolio') renderCards(list, role);
    document.querySelectorAll('a[href^="#/"]:not([data-focus])').forEach(link => {
      link.href = routeLink(link.getAttribute('href').slice(2).split('?')[0], role);
    });
    for (const link of document.querySelectorAll('[data-focus]')) {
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
    document.title = (project ? project.name + '｜卢鸿宇作品集' : names[page]) + (role === 'all' ? '' : ' · ' + mode.label);
    document.body.classList.toggle('fixed-page', page === 'home');
    if (previous !== route) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (previous !== undefined) target.focus({ preventScroll: true });
    }
    previous = route;
  }

  window.addEventListener('hashchange', renderRoute);
  renderRoute();
  document.body.classList.add('page-ready');
})();
