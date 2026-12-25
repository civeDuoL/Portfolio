(() => {
  if (location.protocol !== 'file:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
  const open = document.querySelector('.job-open');
  const dialog = document.querySelector('#job-editor');
  const get = selector => dialog.querySelector(selector);
  const jd = get('#job-text');
  const role = get('#job-role');
  const site = get('#job-site');
  const link = get('#job-link');
  const copy = get('[data-job-copy]');
  const preview = get('[data-job-preview]');
  const feedback = get('#job-feedback');
  const skills = get('#job-skills');
  const list = get('#job-list');
  const auto = role.options[0];
  const disabled = new Set();
  let requirements;
  open.hidden = false;
  for (const [key, value] of Object.entries(perspectives)) {
    role.add(new Option(value.label, key));
  }

  function updateLink() {
    const address = site.value.trim();
    let prefix = '';
    if (address) {
      try {
        const url = new URL(address);
        if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
            url.href.includes('?') || url.href.includes('#')) throw new Error();
        prefix = url.href;
      } catch {
        site.setAttribute('aria-invalid', 'true');
        link.value = '';
        copy.disabled = true;
        feedback.textContent = '请填写 HTTPS 首页地址，不含账号、查询参数或 # 后缀。';
        return;
      }
    }
    site.removeAttribute('aria-invalid');
    link.value = prefix + preview.getAttribute('href');
    copy.disabled = false;
    copy.textContent = prefix ? '复制投递链接' : '复制链接后缀';
    feedback.textContent = prefix ? '请确认上方网址是公开作品集的首页。' : '未填写网址时，将复制的后缀接在作品集网址后。';
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function renderRanking() {
    const focus = role.value === 'auto' ? requirements.role : role.value;
    const selected = requirements.skills.filter(s => !disabled.has(s.label));
    const { rows, order, missing } = matchJob(recommendations(projects, focus), selected,
      p => p.stack || projectArt.get(p.id)?.stack);
    const matched = rows.filter(r => r.matches.length).length;
    const label = perspectives[focus].label;
    get('#job-status').textContent = label + ' · ' + (matched ? matched + ' 个项目有依据，展开可核对原文'
      : !jd.value.trim() ? '当前默认顺序'
      : !requirements.skills.length ? '未识别到支持的要求，沿用默认顺序'
      : !selected.length ? '已取消全部要求，沿用默认顺序' : '未找到匹配依据，沿用默认顺序');
    get('#job-missing').textContent = missing.length ? '本视角未找到依据的要求有 ' + missing.join('、') + '。' : '';
    list.replaceChildren();
    for (const [i, { project, matches, originalRank }] of rows.entries()) {
      const li = document.createElement('li');
      const line = element(matches.length ? 'summary' : 'div', '');
      line.className = 'job-rank';
      line.append(element('span', String(i + 1).padStart(2, '0')), element('strong', project.name));
      if (originalRank !== i + 1) line.append(element('small', '原第 ' + originalRank + ' 位'));
      if (matches.length) {
        const details = document.createElement('details');
        line.append(element('b', matches.length + '/' + selected.length + ' 项 · ' + matches.map(m => m.label).join(' · ')));
        details.append(line);
        const quotes = new Map();
        for (const match of matches) {
          if (!quotes.has(match.text)) quotes.set(match.text, { source: match.source, labels: [] });
          quotes.get(match.text).labels.push(match.label);
        }
        for (const [text, { source, labels }] of quotes) {
          const quote = document.createElement('blockquote');
          quote.append(element('strong', labels.join('、') + ' · ' + source), element('p', text));
          details.append(quote);
        }
        li.append(details);
      } else li.append(line);
      list.append(li);
    }
    preview.setAttribute('href', routeLink('portfolio', focus, null, null, order));
    updateLink();
  }

  function analyze() {
    get('[data-job-sample]').hidden = Boolean(jd.value.trim());
    if (!jd.value.trim()) disabled.clear();
    requirements = jobRequirements(jd.value);
    auto.textContent = '自动判断 · ' + perspectives[requirements.role].label;
    skills.replaceChildren();
    for (const { label } of requirements.skills) {
      const chip = element('button', label);
      chip.type = 'button';
      chip.setAttribute('aria-pressed', String(!disabled.has(label)));
      chip.addEventListener('click', () => {
        if (!disabled.delete(label)) disabled.add(label);
        chip.setAttribute('aria-pressed', String(!disabled.has(label)));
        renderRanking();
      });
      skills.append(chip);
    }
    get('#job-hint').textContent = requirements.skills.length
      ? '点选要求，决定哪些参与排序。' : '支持中英文关键词，可先试用示例。';
    renderRanking();
  }

  function clearDraft() {
    jd.value = site.value = link.value = '';
    disabled.clear();
    requirements = null;
    list.replaceChildren();
    skills.replaceChildren();
    preview.removeAttribute('href');
    auto.textContent = '自动判断';
    for (const id of ['#job-hint', '#job-missing', '#job-status', '#job-feedback']) get(id).textContent = '';
  }

  open.addEventListener('click', () => {
    role.value = activePriority.role === 'all' ? 'auto' : activePriority.role;
    analyze();
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  jd.addEventListener('input', analyze);
  role.addEventListener('change', renderRanking);
  site.addEventListener('input', updateLink);
  get('[data-job-sample]').addEventListener('click', () => {
    jd.value = '软件开发工程师\n负责微信小程序交互实现，熟悉 JavaScript、云函数和 CloudBase，有真机调试经验。';
    disabled.clear();
    role.value = 'auto';
    analyze();
  });
  get('[data-job-clear]').addEventListener('click', () => {
    clearDraft();
    role.value = 'auto';
    analyze();
    jd.focus();
  });
  copy.addEventListener('click', async () => {
    const value = link.value;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      if (value === link.value) feedback.textContent = site.value ? '已复制投递链接。' : '已复制后缀，请接在作品集网址后。';
    } catch {
      if (value !== link.value) return;
      link.select();
      feedback.textContent = '已选中链接，请手动复制。';
    }
  });
  get('[data-job-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', clearDraft);
  window.addEventListener('pagehide', () => { dialog.close(); clearDraft(); });
  window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
})();
