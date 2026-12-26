const perspectives = {
  all: { label: '综合', intro: '音乐算法、产品设计与软件开发' },
  algorithm: { label: '算法研究', intro: '模型训练、实验对照与评估结果' },
  product: { label: '产品设计', intro: '用户需求、交互流程与产品设计决策' },
  development: { label: '软件开发', intro: '技术实现、工程验证与软件交付' }
};

// Only project routes accept a perspective or a custom order. Language is site-wide.
function formatRoute(route, { role = 'all', order, chapter, work, english } = {}) {
  const params = new URLSearchParams();
  const detail = route.startsWith('project-');
  if (route === 'portfolio' || detail) {
    if (role !== 'all') params.set('focus', role);
    if (order) params.set('pick', order);
    if (detail && chapter) params.set('chapter', chapter);
    if (detail && chapter && work) params.set('work', work);
  }
  if (english) params.set('lang', 'en');
  return '#/' + route + (params.size ? '?' + params : '');
}

function resolveRoute(hash, catalog, rank, prioritize) {
  const [path, query] = hash.slice(1).split('?');
  let route;
  try { route = decodeURIComponent(path.replace(/^\/|\/$/g, '')); } catch { route = ''; }
  const params = new URLSearchParams(query);
  const language = params.get('lang') === 'en';
  const detail = catalog.some(p => route === 'project-' + p.id);
  if (route !== 'portfolio' && !detail) {
    const about = route === 'about';
    return { page: about ? 'about' : 'home', route: about ? 'about' : '', english: language };
  }

  const focus = params.get('focus');
  let role = Object.hasOwn(perspectives, focus) ? focus : 'all';
  let list = rank(catalog, role);
  const matchesRoute = p => route === 'project-' + p.id;
  // Old project links may specify a perspective the project no longer supports.
  const fallback = detail && !list.some(matchesRoute);
  if (fallback) {
    role = 'all';
    list = rank(catalog, role);
  }
  const priority = prioritize(list, fallback ? '' : params.get('pick'));
  const project = detail ? priority.list.find(matchesRoute) : undefined;
  const chapter = project?.sections.find(s => s.chapter === params.get('chapter'))?.chapter;
  return {
    page: detail ? 'detail' : 'portfolio', route, role, ...priority, project, chapter,
    work: chapter ? params.get('work') : null, english: language
  };
}

if (typeof module !== 'undefined') module.exports = { formatRoute, resolveRoute };
