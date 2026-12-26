import { readdirSync, readFileSync, writeFileSync, existsSync, renameSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import ranking from '../js/projects/perspectives.js';
import { auditProjects, sensitive, validDay } from './quality.mjs';
import { auditSite, probeLinks } from './site-check.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
export const dataPath = 'js/data/projects.generated.js';
const output = join(root, dataPath);

// Only identity and presentation metadata live here. Status, measurements and copy come from reports.
const aliases = new Map([
  ['pianote', 'pianote'], ['scoretandem', 'pocket-practice'], ['pocket practice', 'pocket-practice'],
  ['low-latency robust online amt', 'amt'], ['低延迟钢琴自动转录', 'amt'],
  ['mir-agent', 'mir-agent'], ['musicsearch', 'musicsearch'], ['日织', 'rizhi'], ['幸福肥拜拜', 'bbhf']
]);

function projectId(file) {
  const key = file.replace(/\.md$/i, '').replace(/[_ ]\d{4}-\d\d-\d\d.*$/, '').trim().toLowerCase();
  return aliases.get(key) || key.replace(/[^a-z0-9\u3400-\u9fff]+/g, '-').replace(/^-|-$/g, '');
}

function plain(s) {
  return s.replace(/[*\x60]/g, '').replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1').trim();
}

const headings = [
  [/^项目分工$/, 'credits'],
  [/^(?:可用于个人网站的)?(?:项目简介|作品集简介|网站简介|项目概述|项目介绍|简介)$/, 'intro'],
  [/^(本期进展|本期变化|最新进展|项目进展|主要进展|核心功能|首次收录|\d{4}-\d\d-\d\d(?:\s*[·｜-]\s*(?:首次收录|本期进展|更新|有更新))?)$/, 'progress'],
  [/^(工程改进与验证|验证结果与范围|验证结果|实验结果|实验与评估|测试结果|项目成果|核心成果|性能优化)$/, 'results'],
  [/^(产品设计|目标用户|使用场景|用户需求|设计决策|交互设计|交互流程|产品体验|功能设计|用户验证|产品迭代)$/, 'product'],
  [/^(算法研究|研究问题|现有方法与不足|研究思路|算法原理|算法设计|研究方法|实验设计|评估方法)$/, 'algorithm'],
  [/^(功能目标|技术选型|系统架构|技术架构|技术难点|解决方案|技术实现|工程实现|软件开发|开发实现|部署与交付)$/, 'development'],
  [/^(下一步|下一步与展示边界|局限性|展示边界|后续计划)$/, 'limits']
];

function metadata(header) {
  const s = plain(header);
  return {
    stack: s.match(/^(?:技术栈|项目标签)[：:][ \t]*(.+)$/m)?.[1].split(/[,，、·]/).map(tag => tag.trim()).filter(Boolean),
    status: s.match(/(?:当前阶段|阶段|当前处于|项目状态)[：:\s]*([^。·\n]+)/)?.[1].trim()
      || s.match(/Windows 桌面预览版正在验收|v\d+(?:\.\d+)+/i)?.[0] || '',
    date: s.match(/(?:最近内容更新|最近实质更新)[于：:\s]*(\d{4}-\d\d-\d\d)/)?.[1]
      || s.match(/\d{4}-\d\d-\d\d/)?.[0] || ''
  };
}

// A single progress report can include experiments that did not ship.
// Keep only reviewed release entries, including the release date, for mixed reports.
function releasedRizhi(project) {
  const release = project.status.match(/^Windows v[\d.]+ 已发布/)?.[0];
  const draft = /开发中|开发版|开发分支|尚未发布|未随.{0,8}发布|伙伴|对话助手|聊天|模拟模型/;
  if (!draft.test(JSON.stringify(project))) return;
  if (!release) throw new Error('请核对日织已发布版本与公开范围');
  const reviewed = {
    progress: ['2026-12-23 · Windows v1.4.0'],
    product: ['计划临时有变', '回顾时间分配'],
    development: ['离线语音', '存储与恢复']
  };
  if (release !== 'Windows v1.4.0 已发布') throw new Error('请核对日织新版公开条目和截图');
  project.status = release;
  project.date = reviewed.progress[0].slice(0, 10);
  project.sections = project.sections.map(section => ({
    ...section, items: section.items.filter(item => reviewed[section.kind]?.includes(item.title))
  })).filter(section => section.items.length);
  if (!project.sections.some(s => s.kind === 'progress') || draft.test(JSON.stringify(project))) {
    throw new Error('请核对日织公开条目是否与发布版本一致');
  }
}

export function parseReport(file, raw) {
  const id = projectId(file);
  const source = raw.replace(/\r/g, '').replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/^[ \t]*(\x60{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^[ \t]*\1[ \t]*$|(?![\s\S]))/gm, '').trim();
  const [header, ...parts] = source.split(/^##[ \t]+/m);
  const title = plain(header.match(/^#\s+(.+)$/m)?.[1] || '').replace(/\s*项目进度$/, '');
  const [name, subtitle = ''] = title.split(/\s*[｜|·]\s*/);
  const project = { id, name, subtitle, ...metadata(header), intro: '', sections: [] };
  if (id === 'amt') {
    project.name = '低延迟钢琴自动转录';
    project.subtitle = '混响中的起音识别';
  }
  if (id === 'pocket-practice' && !subtitle) project.subtitle = '分声部伴奏与同步练习';
  if (!id || !project.name) throw new Error(file + ' 缺少项目名或一级标题');
  for (const part of parts) {
    const [line, ...lines] = part.trim().split(/^#{3,6}[ \t]+/m)[0].split('\n');
    const heading = plain(line);
    const kind = headings.find(([match]) => match.test(heading))?.[1];
    if (!kind || /内部|核对|素材|私密|不公开/.test(heading)) continue;
    // Only named public rows are accepted. Credits are never ranking evidence.
    if (kind === 'credits') {
      project.credits ??= [];
      for (const row of lines.map(s => s.trim()).filter(Boolean)) {
        const match = row.match(/^[-*+]\s+\*\*(独立完成|个人贡献|协作分工|第三方技术|参考资料)\*\*[：:\s]*(.+)$/);
        if (!match || !plain(match[2])) throw new Error(file + ' 项目分工请使用带公开标签的列表');
        project.credits.push({ label: match[1], text: plain(match[2]) });
      }
      if (!project.credits.length) throw new Error(file + ' 项目分工为空');
      continue;
    }
    let section = { kind, title: kind === 'progress' ? '项目进展' : heading, items: [] };
    const save = () => { if (section.items.length) project.sections.push(section); };
    for (let i = 0; i < lines.length; i++) {
      const row = lines[i].trim();
      if (!row || /项目更名|更新现有项目|内部核对|项目根目录/.test(row)) continue;
      if (kind === 'intro') {
        project.intro += plain(row);
        continue;
      }
      if (row.startsWith('|')) {
        const table = [];
        while (lines[i]?.trim().startsWith('|')) {
          const cells = lines[i++].trim().replace(/^\||\|$/g, '').split('|').map(plain);
          if (!cells.every(cell => /^:?-{2,}:?$/.test(cell))) table.push(cells);
        }
        i--;
        if (table.length < 2 || table.some(cells => cells.length !== table[0].length)) {
          throw new Error(file + ' 表格不完整');
        }
        if (section.kind === 'progress') {
          save();
          section = { kind: 'results', title: '实验结果', items: [] };
        }
        section.items.push({ table });
        continue;
      }
      const item = row.replace(/^(?:[-*+]|\d+[.)])\s+/, '');
      const label = item.match(/^\*\*(.+?)\*\*[\s：:]*/);
      const text = plain(item.slice(label?.[0].length || 0));
      if (text) section.items.push({ title: label ? plain(label[1]) : '', text });
    }
    save();
  }
  if (!project.intro) throw new Error(file + ' 缺少公开的「项目简介」章节');
  if (id === 'rizhi') releasedRizhi(project);
  if (sensitive(project)) {
    throw new Error('公开章节可能有内部路径或敏感信息，请检查');
  }
  return project;
}
// Compare only public facts. A check date or an equivalent reformat is not a publication.
function facts(project) {
  const { date, reportDate, ...content } = project;
  return JSON.parse(JSON.stringify(content));
}

export function planUpdates(published, files, read, { content = false } = {}) {
  const projects = new Map(published.map(p => [p.id, p]));
  const candidates = new Map();
  const conflicts = [];
  const changed = [];
  for (const file of files.sort()) {
    if (/^[._]/.test(file)) continue;
    const match = file.match(/^(.+)_(\d{4}-\d{2}-\d{2})_有更新\.md$/);
    if (content ? !file.endsWith('.md') : !match) continue;
    if (sensitive(file.slice(0, -3))) {
      conflicts.push('报告文件名可能包含敏感信息');
      continue;
    }
    const id = projectId(file);
    const old = projects.get(id);
    const day = match?.[2];
    if (!content) {
      if (!validDay(day)) {
        conflicts.push(id + ' 文件日期无效');
        continue;
      }
      // The original seven-project snapshot predates reportDate. Its date was the report day.
      if (day <= (old?.reportDate || old?.date || '')) continue;
    } else if (old?.reportDate) continue;
    if (candidates.has(id)) {
      conflicts.push(id + ' 存在多份待更新报告');
      candidates.set(id, null);
    } else candidates.set(id, { file, day });
  }

  for (const [id, input] of candidates) {
    if (!input) continue;
    const { file, day } = input;
    try {
      const next = parseReport(file, read(file));
      const old = projects.get(id);
      if (old) {
        if (old.credits && !next.credits) throw new Error('缺少原有项目分工，请核对');
        const lost = old.sections.filter(s => !next.sections.some(n => n.kind === s.kind));
        if (lost.length) throw new Error('缺少原有章节，请核对 ' + lost.map(s => s.title).join('、'));
        if (isDeepStrictEqual(facts(next), facts(old))) continue;
        if (next.date && old.date && next.date < old.date) throw new Error('正文日期早于已发布版本');
      }
      if (!content) {
        next.reportDate = day;
        next.date ||= day;
      }
      projects.set(id, next);
      changed.push(next.name);
    } catch (error) {
      const reason = error.code ? '无法读取报告' : error.message.replace(file + ' ', '');
      conflicts.push(id + ' ' + reason);
    }
  }
  return { projects: [...projects.values()], changed, conflicts };
}

export function rankingChanges(previous, updated) {
  const changes = [];
  for (const [role, label] of Object.entries({ all: '综合', algorithm: '算法研究', product: '产品设计', development: '软件开发' })) {
    const top = projects => ranking.recommendations(projects, role).slice(0, 3).map(p => p.name).join('、');
    const before = top(previous);
    const after = top(updated);
    if (before !== after) changes.push(label + '前三名　' + before + ' → ' + after);
  }
  return changes;
}

export function publicationReport({ today, plan, published, site, probes, diverged }) {
  const issues = [
    ...plan.conflicts.map(message => ({ level: '阻止', id: 'report', code: 'input.conflict', message })),
    ...auditProjects(plan.projects, published, today), ...site.issues
  ];
  if (diverged) issues.push({ level: '阻止', id: 'site', code: 'draft.diverged',
    message: '存在不同的本地草稿，请与已发布数据核对' });
  for (const { id, label, status, ok } of probes || []) {
    if (!ok) issues.push({ level: '复核', id, code: 'link.http', message: label + ' 请求返回 ' + status + '，请人工确认' });
  }
  const blocked = issues.filter(i => i.level === '阻止').length;
  const safe = value => sensitive(value) ? '敏感字段已隐藏' : value.replace(/[\r\n]+/g, ' ');
  const changes = rankingChanges(published, plan.projects);
  const lines = [
    '# 作品集发布检查 · ' + today, '',
    (blocked ? '暂停生成，保留原数据。' : '自动检查通过。') + ' 阻止 ' + blocked + ' 项，复核 ' + (issues.length - blocked) + ' 项。',
    '', '## 公开内容预览', '',
    '- 检查 ' + plan.projects.length + ' 个项目、' + site.views + ' 种项目视角组合、' + site.images + ' 张截图和 ' + site.assets + ' 个站内文件。',
    plan.changed.length ? '- 候选更新为 ' + plan.changed.map(safe).join('、') : '- 没有待发布的公开变化。',
    ...(changes.length ? changes.map(c => '- ' + safe(c)) : ['- 各视角前三名保持不变。']),
    '', '## 检查结果', '',
    ...issues.map(i => '- ' + i.level + ' · ' + safe(i.id) + ' · ' + i.code + ' · ' + safe(i.message)),
    ...(issues.length ? [] : ['未发现异常。']),
    '', '## 外部链接', '',
    ...(probes ? probes.map(p => '- ' + safe(p.id) + ' · ' + safe(p.label) + ' · ' + p.status)
      : ['已检查 ' + site.links.length + ' 个外链的格式。可用 --links 检查网络响应。']),
    '', '规则检查无法确认实验真实性、图片中的个人信息或外链页面内容。发布前请核对复核项。', ''
  ];
  return { blocked, markdown: lines.join('\n') };
}

async function build() {
  const flags = process.argv.slice(2);
  if (flags.some(flag => !['--check', '--content', '--report', '--links'].includes(flag))) {
    throw new Error('用法：node scripts/projects.mjs [--check] [--content] [--report] [--links]');
  }
  const content = flags.includes('--content');
  const folder = join(root, content ? 'content' : 'updates');
  const files = existsSync(folder) ? readdirSync(folder, { withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => entry.name) : [];
  // Use the last pushed data, never a draft left by a failed or cancelled publication.
  const gitOptions = { cwd: root, encoding: 'utf8', windowsHide: true };
  // Until the directory move reaches origin/main, the published data is at the root.
  const publishedPath = execFileSync('git', ['ls-tree', '--name-only', 'origin/main', '--', dataPath],
    gitOptions).trim() || 'projects.generated.js';
  const previous = execFileSync('git', ['show', 'origin/main:' + publishedPath], gitOptions).replace(/\r/g, '');
  const published = JSON.parse(previous.slice(previous.indexOf('[')).trim().replace(/;$/, ''));
  const plan = planUpdates(published, files, file => readFileSync(join(folder, file), 'utf8'), { content });
  const prefix = '// 由 node scripts/projects.mjs 生成，请修改项目文档。\nconst projects = ';
  const result = prefix + JSON.stringify(plan.projects, null, 2) + ';\n';
  const localData = () => readFileSync(output, 'utf8').replace(/\r/g, '');
  const site = auditSite(root, plan.projects);
  const probes = flags.includes('--links') ? await probeLinks(site.links) : null;
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const local = localData();
  const { blocked, markdown } = publicationReport({ today, plan, published, site, probes,
    diverged: local !== previous && local !== result });
  console.log(markdown);
  if (flags.includes('--report')) {
    mkdirSync(join(root, 'reports'), { recursive: true });
    writeFileSync(join(root, 'reports', 'publication-check.md'), markdown);
  }
  if (blocked) {
    process.exitCode = 1;
    return;
  }
  if (flags.includes('--check') || !plan.changed.length) return;
  if (local === result) return console.log('已生成相同草稿，请核对发布状态。');
  if (localData() !== previous) throw new Error('检查期间本地数据已变化，未覆盖网站数据。');
  const temp = output + '.' + process.pid + '.tmp';
  writeFileSync(temp, result, { flag: 'wx' });
  renameSync(temp, output);
  console.log('已更新网站数据，共 ' + plan.projects.length + ' 个项目。');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await build();
