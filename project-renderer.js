const projectArt = new Map([
  ['pianote', { stack: ['Unity / C#', 'Python', 'MatchMaker', 'online_amt'] }],
  ['pocket-practice', { label: 'LOCAL AUDIO PRACTICE', stack: ['Python', 'FFmpeg', 'JavaScript / Canvas', 'SQLite', 'ONNX'] }],
  ['amt', { label: 'PIANO TRANSCRIPTION', cover: 'Online AMT', stack: ['GRU', 'RTT', 'MAESTRO'],
    links: [['相关应用 · Pianote', '#/project-pianote']] }],
  ['mir-agent', { label: 'LITERATURE SEARCH', stack: ['多语言 E5', 'PDF', 'MySQL'],
    links: [['项目源码', 'https://github.com/civeDuoL/MIR-Agent']] }],
  ['musicsearch', { label: 'MUSIC RETRIEVAL', stack: ['音乐检索', '哼唱搜歌'] }],
  ['rizhi', { image: 'images/rizhi/任务页.svg', stack: ['Electron', 'JavaScript', 'Tesseract.js', 'SheetJS'],
    links: [['体验网页版', 'https://rizhi-7jb.pages.dev/'], ['网页版源码', 'https://github.com/civeDuoL/RiZhi-Website'], ['Windows 源码', 'https://github.com/civeDuoL/RiZhi-Windows']] }],
  ['bbhf', { image: 'images/bbhf/bbhf-01.svg', stack: ['JavaScript', 'CloudBase', '云函数', '云数据库'],
    links: [['查看 DEMO 源码', 'https://github.com/LouDev1c/ByeByeHappinessFat']] }]
]);

function escapeHTML(text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function cover(project, detail = false) {
  const { id, name, subtitle } = project;
  const art = projectArt.get(id) || {};
  const base = detail ? 'work-image' : 'project-thumb';
  if (art.image) {
    if (detail) return document.getElementById('gallery-' + id).innerHTML;
    return '<div class="project-thumb"><img alt="" loading="lazy" decoding="async" src="' + art.image + '"></div>';
  }
  if (id === 'pianote') {
    return `<div class="${base} pianote-cover pianote-cover--${detail ? 'hero' : 'card'}" aria-hidden="true">
      <div class="pianote-cover__copy"><strong>Pianote</strong><span>PIANO · MIDI · AUDIO</span></div>
      <div class="pianote-keys">${'<i></i>'.repeat(7)}</div>
    </div>`;
  }
  return `<div class="${base} text-project-cover cover-${escapeHTML(id)} ${detail ? 'text-project-cover--hero' : ''}" aria-hidden="true">
    <span>${art.label || 'SELECTED PROJECT'}</span>
    <strong>${escapeHTML(art.cover || name).replace(/([a-z])([A-Z])/g, '$1<wbr>$2')}</strong>
    <small>${escapeHTML(subtitle)}</small>
  </div>`;
}

function tagList(project, role, detail = false, credits = []) {
  const stack = project.stack || projectArt.get(project.id)?.stack || [];
  const tags = role === 'development' ? [...stack, ...project.tags] : [...project.tags.slice(0, 3), ...stack, ...project.tags];
  const mentioned = credits.flatMap(row => row.entries.map(entry => entry.text));
  const visible = [...new Set(tags)].filter(tag => !mentioned.some(text => text.includes(tag)));
  if (!visible.length) return '';
  return `<ul class="${detail ? 'tech-stack' : 'project-card__tags'}">${visible.slice(0, detail ? 8 : 4)
    .map(t => '<li>' + escapeHTML(t) + '</li>').join('')}</ul>`;
}

function emphasis(project, detail = false) {
  const item = project.highlight;
  if (!item) return '';
  const stage = !detail && /预实验|调研|方案设计|实验设计/.test(project.status)
    ? `<span class="compact-stage">${escapeHTML(project.status)} · </span>` : '';
  return `<p class="${detail ? 'detail-emphasis' : 'project-card__result'}">
    <strong>${stage}${escapeHTML(item.title || '项目进展')}</strong>${escapeHTML(item.text)}</p>`;
}

function renderCards(list, role) {
  document.querySelector('.project-grid').innerHTML = list.map(project => {
    const sentences = project.intro.split(/(?<=[。！？])/);
    const summary = sentences[0].length < 30 ? sentences.slice(0, 2).join('') : sentences[0];
    return `<a class="project-card ${role === 'all' ? '' : 'role-card'}" data-project="${escapeHTML(project.id)}" href="${routeLink('project-' + project.id, role)}">
      ${cover(project)}
      <span class="project-tag">${escapeHTML(project.status || project.subtitle || '项目')}</span>
      <h3>${escapeHTML(project.name)}</h3>
      <p class="project-card__summary">${escapeHTML(summary)}</p>
      ${tagList(project, role)}
      ${emphasis(project)}
    </a>`;
  }).join('');
}

function reportTable(table, title) {
  const [headers, ...rows] = table;
  return `<div class="table-wrap" tabindex="0"><table aria-label="${escapeHTML(title)}">
    <thead><tr>${headers.map(cell => '<th scope="col">' + escapeHTML(cell) + '</th>').join('')}</tr></thead>
    <tbody>${rows.map(([label, ...values]) =>
      '<tr><th scope="row">' + escapeHTML(label) + '</th>' + values.map(v => '<td>' + escapeHTML(v) + '</td>').join('') + '</tr>'
    ).join('')}</tbody></table></div>`;
}

function renderEntry(item, heading) {
  if (item.table) return reportTable(item.table, heading);
  const label = item.label || item.title;
  const title = label ? '<h3>' + escapeHTML(label) + '</h3>' : '';
  const tone = item.tone ? ' story-' + item.tone : '';
  const note = item.aside
    ? `<span class="story-note"><strong>${escapeHTML(item.aside.caption)}</strong>${escapeHTML(item.aside.text)}</span>` : '';
  return `<div class="report-paragraph${tone}">${title}<p>${escapeHTML(item.main || item.text)}${note}</p></div>`;
}

function renderSection(section, index, project, role) {
  const { chapter, heading } = section;
  const entries = section.items.flatMap(item => item.blocks || item);
  const body = entries.map(item => renderEntry(item, heading)).join('');
  const numbered = entries.length > 1 && !['results', 'limits'].includes(section.kind);
  return `<section class="case-study-section report-section" data-chapter="${chapter}" tabindex="-1" aria-labelledby="heading-${chapter}">
    <div class="case-section-header"><div><p class="case-kicker"><a href="${routeLink('project-' + project.id, role)}" aria-label="返回${escapeHTML(project.name)}项目概览">${escapeHTML(project.name)} ↑</a> · ${String(index + 1).padStart(2, '0')} / ${escapeHTML(section.label)}</p>
    <h2 id="heading-${chapter}">${escapeHTML(heading)}</h2></div>
    <button type="button" class="copy-link" data-copy="${chapter}" aria-label="复制「${escapeHTML(heading)}」章节链接">复制章节链接</button></div>
    <div class="report-body${numbered ? ' story-steps' : ''}">${body}</div>
  </section>`;
}

function renderCredits(rows, route, role) {
  if (!rows.length) return '';
  return `<dl class="project-credits" aria-label="项目分工与技术来源">${rows.map(({ label, entries }) =>
    `<div><dt>${escapeHTML(label)}</dt><dd>${entries.map(({ text, chapter, index }) => chapter
      ? `<a href="${routeLink(route, role, chapter, text)}" data-entry="${index}">${escapeHTML(text)}</a>`
      : `<span>${escapeHTML(text)}</span>`).join('')}</dd></div>`
  ).join('')}</dl>`;
}

function renderDetail(project, role, list) {
  const container = document.querySelector('.project-case');
  const links = projectArt.get(project.id)?.links || [];
  const { status, date } = project;
  const { question, sections } = buildStory(project, role);
  const subtitle = question || project.subtitle;
  const route = 'project-' + project.id;
  const credits = projectCredits({ ...project, sections, stack: project.stack || projectArt.get(project.id)?.stack }, role);
  const next = list[(list.indexOf(project) + 1) % list.length];
  container.innerHTML = `
    <section class="work-card detail-card">
      ${cover(project, true)}
      <div class="work-info">
        <div class="work-index">${[status, date].filter(Boolean).map(escapeHTML).join(' · ')}</div>
        <h1>${escapeHTML(project.name)}</h1>
        ${subtitle ? '<p class="project-subtitle">' + escapeHTML(subtitle) + '</p>' : ''}
        ${renderCredits(credits, route, role)}
        <p class="work-summary">${escapeHTML(project.intro)}</p>
        ${emphasis(project, true)}
        ${tagList(project, role, true, credits)}
        <div class="project-actions">${links.map(([label, url], i) =>
          `<a class="project-link ${i ? 'secondary' : ''}" href="${url}" ${url.startsWith('https:') ? 'target="_blank" rel="noopener noreferrer"' : ''}>${label} ↗</a>`
        ).join('')}</div>
      </div>
    </section>
    <nav class="chapter-links" aria-label="章节导航">${sections.map((s, i) =>
      `<a data-target="${s.chapter}" href="${routeLink(route, role, s.chapter)}" aria-label="${escapeHTML(s.label + ' · ' + s.heading)}"><span>${String(i + 1).padStart(2, '0')}</span> ${escapeHTML(s.label)}</a>`
    ).join('')}</nav>
    ${sections.map((section, i) => renderSection(section, i, project, role)).join('')}
    <nav class="project-footer" aria-label="继续浏览">
      <a class="back-button" href="${routeLink('portfolio', role)}">← 项目列表</a>
      ${next === project ? '' : `<a class="next-project" href="${routeLink('project-' + next.id, role)}"><small>下一个项目</small>${escapeHTML(next.name)} →</a>`}
    </nav>`;
  container.querySelectorAll('[data-project-gallery]').forEach(initGallery);
}
