const projectArt = new Map([
  ['pianote', { stack: ['Unity / C#', 'Python', 'MatchMaker', 'SIT · 有谱先验'] }],
  ['pocket-practice', { label: 'LOCAL AUDIO PRACTICE', stack: ['Python', 'FFmpeg', 'JavaScript / Canvas', 'SQLite', 'ONNX'] }],
  ['amt', { label: 'PIANO TRANSCRIPTION', cover: 'Online AMT', stack: ['GRU', 'RTT', 'MAESTRO', 'AMT · 无谱参照'] }],
  ['mir-agent', { label: 'LITERATURE SEARCH', stack: ['多语言 E5', 'PDF', 'MySQL'],
    links: [['项目源码', 'https://github.com/civeDuoL/MIR-Agent']] }],
  ['musicsearch', { label: 'MUSIC RETRIEVAL', stack: ['音乐检索', '哼唱搜歌'] }],
  ['rizhi', { stack: ['Electron', 'JavaScript', 'Tesseract.js', 'SheetJS'],
    links: [['体验网页版', 'https://rizhi-7jb.pages.dev/'], ['网页版源码', 'https://github.com/civeDuoL/RiZhi-Website'], ['Windows 源码', 'https://github.com/civeDuoL/RiZhi-Windows']] }],
  ['bbhf', { stack: ['JavaScript', 'CloudBase', '云函数', '云数据库'],
    links: [['查看 DEMO 源码', 'https://github.com/LouDev1c/ByeByeHappinessFat']] }]
]);

function escapeHTML(text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function detailCover(project) {
  const { id, name, subtitle } = project;
  const gallery = projectGalleries.get(id);
  if (gallery) return galleryMarkup(project, gallery);
  const art = projectArt.get(id) || {};
  return `<div class="work-image text-project-cover cover-${escapeHTML(id)} text-project-cover--hero" aria-hidden="true">
    <span>${art.label || 'SELECTED PROJECT'}</span>
    <strong>${escapeHTML(art.cover || name).replace(/([a-z])([A-Z])/g, '$1<wbr>$2')}</strong>
    <small>${escapeHTML(subtitle)}</small>
  </div>`;
}

const projectIcons = new Set(['pianote', 'pocket-practice', 'amt', 'mir-agent', 'musicsearch', 'rizhi', 'bbhf']);
if (typeof module !== 'undefined') module.exports = { projectArt, projectIcons };

function projectIcon({ id, name }) {
  const content = projectIcons.has(id)
    ? `<img src="images/icons/${id}.svg" width="80" height="80" alt="">`
    : escapeHTML(Array.from(name)[0] || '·');
  return `<span class="project-icon" aria-hidden="true">${content}</span>`;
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

function emphasis(project, role) {
  const { metric, result } = cardContent(project, role);
  const item = metric || result || project.highlight;
  if (!item) return '';
  const text = metric ? metric.value + '。' + metric.scope : item.text;
  return `<p class="detail-emphasis"><strong>${escapeHTML(item.title || '项目进展')}</strong>${escapeHTML(text)}</p>`;
}

function renderCards(list, role) {
  document.querySelector('.project-grid').innerHTML = list.map(project => {
    const { description } = cardContent(project, role);
    const subtitle = project.subtitle || project.status;
    return `<a class="project-card" data-project="${escapeHTML(project.id)}" href="${routeLink('project-' + project.id, role)}">
      <div class="card-row"><div class="project-card__header">
        ${projectIcon(project)}
        <div class="project-card__identity">
          <h3>${escapeHTML(project.name).replace(/([a-z])([A-Z])/g, '$1<wbr>$2')}</h3>
          ${subtitle && subtitle !== description ? '<p>' + escapeHTML(subtitle) + '</p>' : ''}
        </div>
      </div></div>
      <div class="card-row"><p class="project-card__summary">${escapeHTML(description)}</p></div>
      <div class="card-row">${tagList(project, role)}</div>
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
  if (item.table) {
    const table = reportTable(item.table, heading);
    const chart = reportChart(item.table);
    return chart ? renderComparison(chart, table) : table;
  }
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
    ${project.id === 'pocket-practice' && chapter === 'progress' ? practiceDemo() : ''}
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

function projectNavigation(project, role, list) {
  const next = list[(list.indexOf(project) + 1) % list.length];
  const related = relatedProjects(project, role, list);
  const showNext = next && next.id !== project.id && !related.some(r => r.candidate.id === next.id);
  return `${related.length ? `<nav class="related-projects" aria-label="相关项目">
      <h2>相关项目</h2>
      <div>${related.map(({ candidate, type, reason }) => {
        const follows = next.id === candidate.id;
        return `<a class="related-link${follows ? ' next-project' : ''}" href="${routeLink('project-' + candidate.id, role)}">
          <small>${escapeHTML(type)}${follows ? ' · 下一个项目' : ''}</small>
          <strong>${escapeHTML(candidate.name)} →</strong>
          <span>${escapeHTML(reason)}</span>
        </a>`;
      }).join('')}</div>
    </nav>` : ''}
    <nav class="project-footer" aria-label="继续浏览">
      <a class="back-button" href="${routeLink('portfolio', role)}">← 项目列表</a>
      ${showNext ? `<a class="next-project" href="${routeLink('project-' + next.id, role)}"><small>下一个项目</small>${escapeHTML(next.name)} →</a>` : ''}
    </nav>`;
}

function renderDetail(project, role, list) {
  const container = document.querySelector('.project-case');
  const links = [...(projectArt.get(project.id)?.links || [])];
  const { status, date } = project;
  const { question, sections } = buildStory(project, role);
  const subtitle = question || project.subtitle;
  const route = 'project-' + project.id;
  if (project.id === 'pocket-practice' && sections.some(s => s.chapter === 'progress')) {
    links.push(['试听跟练示例', routeLink(route, role, 'progress')]);
  }
  const credits = projectCredits({ ...project, sections, stack: project.stack || projectArt.get(project.id)?.stack }, role);
  container.innerHTML = `
    <section class="work-card detail-card">
      ${detailCover(project)}
      <div class="work-info">
        <div class="work-index">${[status && escapeHTML(status), date && `<time>${escapeHTML(date)}</time>`].filter(Boolean).join(' · ')}</div>
        <h1>${escapeHTML(project.name)}</h1>
        ${subtitle ? '<p class="project-subtitle">' + escapeHTML(subtitle) + '</p>' : ''}
        ${renderCredits(credits, route, role)}
        <p class="work-summary">${escapeHTML(project.intro)}</p>
        ${emphasis(project, role)}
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
    ${projectNavigation(project, role, list)}`;
  container.querySelectorAll('[data-project-gallery]').forEach(initGallery);
  container.querySelectorAll('[data-comparison]').forEach(initComparison);
  container.querySelectorAll('[data-practice]').forEach(initPracticeDemo);
}
