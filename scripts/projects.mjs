import { readdirSync, readFileSync, writeFileSync, existsSync, watch, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'projects.generated.js');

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
  [/^(?:可用于个人网站的)?(?:项目简介|作品集简介|项目概述|项目介绍|简介)$/, 'intro'],
  [/^(本期进展|最新进展|项目进展|主要进展|核心功能|首次收录|\d{4}-\d\d-\d\d(?:\s*[·｜-]\s*(?:首次收录|本期进展|更新|有更新))?)$/, 'progress'],
  [/^(工程改进与验证|验证结果与范围|验证结果|实验结果|实验与评估|测试结果|项目成果|核心成果|性能优化)$/, 'results'],
  [/^(产品设计|用户需求|交互设计|产品体验|功能设计)$/, 'product'],
  [/^(算法研究|算法原理|算法设计|研究方法|实验设计)$/, 'algorithm'],
  [/^(技术架构|技术实现|工程实现|软件开发|开发实现)$/, 'development'],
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

export function parseReport(file, raw) {
  const id = projectId(file);
  const source = raw.replace(/\r/g, '').replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/^\s*\x60\x60\x60[\s\S]*?^\s*\x60\x60\x60.*$/gm, '').trim();
  const [header, ...parts] = source.split(/^#{2,6}\s+/m);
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
    const [line, ...lines] = part.trim().split('\n');
    const heading = plain(line);
    const kind = headings.find(([match]) => match.test(heading))?.[1];
    if (!kind || /内部|核对|素材|私密|不公开/.test(heading)) continue;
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
  if (/[a-z]:[\\/]|\/(?:home|Users)\/|\.md\b|\.git\b|(?:密钥|密码|token)\s*[:=：]|[a-f0-9]{40,}/i.test(JSON.stringify(project))) {
    throw new Error(file + ' 公开章节可能有内部路径或敏感信息，请检查');
  }
  return project;
}

export function collect(base) {
  const projects = new Map();
  for (const dir of ['content', 'updates']) {
    const folder = join(base, dir);
    if (!existsSync(folder)) continue;
    const seen = new Set();
    for (const file of readdirSync(folder).sort()) {
      if (!/^[^._].*\.md$/i.test(file) || /^README\.md$/i.test(file)) continue;
      const project = parseReport(file, readFileSync(join(folder, file), 'utf8'));
      if (seen.has(project.id)) throw new Error('同一项目存在多份报告：' + project.id);
      seen.add(project.id);
      projects.set(project.id, project);
    }
  }
  return [...projects.values()];
}

function build() {
  const projects = collect(root);
  const previous = existsSync(output) ? readFileSync(output, 'utf8').replace(/\r/g, '') : '';
  const prefix = '// 由 node scripts/projects.mjs 生成，请修改项目文档。\nconst projects = ';
  if (previous && !process.argv.includes('--allow-remove')) {
    const old = JSON.parse(previous.slice(previous.indexOf('[')).trim().replace(/;$/, ''));
    const missing = old.filter(p => !projects.some(item => item.id === p.id));
    if (missing.length) throw new Error('缺少项目文档，保留原网站数据：' + missing.map(p => p.name).join('、'));
    const incomplete = old.find(p => p.sections.length && !projects.find(item => item.id === p.id).sections.length);
    if (incomplete) throw new Error('未能读取原有项目章节，请检查标题：' + incomplete.name);
  }
  const result = prefix + JSON.stringify(projects, null, 2) + ';\n';
  if (previous !== result) writeFileSync(output, result);
  console.log('已生成 ' + projects.length + ' 个项目：' + projects.map(p => p.name).join('、'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv.includes('--watch')) build();
  else {
    let timer;
    function refresh() {
      try { build(); } catch (error) { console.error(error.message); }
    }
    refresh();
    for (const folder of ['content', 'updates']) {
      mkdirSync(join(root, folder), { recursive: true });
      watch(join(root, folder), () => {
        clearTimeout(timer);
        timer = setTimeout(refresh, 500);
      });
    }
  }
}
