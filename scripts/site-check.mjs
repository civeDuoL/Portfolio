import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import ranking from '../js/projects/perspectives.js';
import story from '../js/projects/project-story.js';
import credits from '../js/projects/project-credits.js';
import renderer from '../js/projects/project-renderer.js';
import galleries from '../js/projects/project-gallery.js';
import practice from '../js/projects/practice-demo.js';
import { sensitive } from './quality.mjs';

export function validAsset(file, data) {
  if (!data?.length) return false;
  const type = file.split('.').at(-1).toLowerCase();
  const at = (pos, value) => data.toString('ascii', pos, pos + value.length) === value;
  if (type === 'png') return data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' && at(12, 'IHDR') && at(data.length - 8, 'IEND');
  if (type === 'svg') {
    const svg = data.toString();
    return /<svg\b/i.test(svg) && /<\/svg>\s*$/i.test(svg) && !/<script\b|\sonload\s*=|javascript:/i.test(svg);
  }
  if (type === 'jpg' || type === 'jpeg') return data[0] === 255 && data[1] === 216 && data.at(-1) === 217;
  if (type === 'webp' || type === 'wav') return at(0, 'RIFF') && at(8, type === 'wav' ? 'WAVE' : 'WEBP');
  if (type === 'mp4') return at(4, 'ftyp');
  if (type === 'xml') return /<urlset\b[^>]*>[\s\S]*<loc>https:\/\/[^<]+<\/loc>[\s\S]*<\/urlset>/.test(data.toString());
  if (type === 'txt') return /^Sitemap: https:\/\//m.test(data.toString());
  return ['js', 'css', 'html'].includes(type);
}

export function siteReferences(projects, index, { projectArt, projectIcons } = renderer,
  { projectGalleries } = galleries) {
  const assets = new Set(['index.html']);
  const links = [];
  const issues = [];
  const add = (level, id, code, message) => issues.push({ level, id, code, message });
  const ids = new Set(projects.map(p => p.id));
  const routes = new Set(['', 'portfolio', 'about', ...[...ids].map(id => 'project-' + id)]);
  function reference(url, id, label) {
    if (url.startsWith('#/')) {
      const [route, search] = url.slice(2).split('?');
      const params = new URLSearchParams(search);
      const focus = params.get('focus') || 'all';
      if (!routes.has(route) || !['all', 'algorithm', 'product', 'development'].includes(focus)) {
        add('阻止', id, 'route.invalid', '站内入口或岗位视角无效');
      }
      return;
    }
    if (url.startsWith('https://') && URL.canParse(url) && !sensitive(url)) {
      const target = new URL(url);
      if (!target.username && !target.password && !target.search && !target.port) {
        links.push({ id, label, url });
        return;
      }
    }
    if (!url || /:|^\/|\\|(?:^|\/)\.\.?(?:\/|$)/.test(url) || sensitive(url) || label !== '页面资源') {
      add('阻止', id, 'link.invalid', '引用地址不合规，请核对站内路径或公开 HTTPS 地址');
    } else assets.add(url);
  }
  const demo = practice.practiceDemo();
  for (const [, url] of (index + demo).matchAll(/\b(?:src|href|poster)=["']([^"']*)["']/g)) {
    reference(url, 'site', '页面资源');
  }
  for (const [, track] of demo.matchAll(/data-track="([^"]+)"/g)) {
    reference('media/midnight/' + track + '.wav', 'pocket-practice', '页面资源');
  }
  let images = 0, views = 0;
  for (const p of projects) {
    if (projectIcons.has(p.id)) assets.add('images/icons/' + p.id + '.svg');
    else add('复核', p.id, 'image.fallback', '尚未配置专属图标，列表将使用首字');
    for (const [label, url] of projectArt.get(p.id)?.links || []) reference(url, p.id, label);
    const gallery = projectGalleries.get(p.id);
    if (!gallery) continue;
    const version = p.status?.match(/v\d+(?:\.\d+)+/i)?.[0];
    const shown = gallery.note.match(/v\d+(?:\.\d+)+/i)?.[0];
    if (version && shown && version !== shown) add('复核', p.id, 'image.version', '图库版本与当前公开阶段不同，请核对截图');
    if (!gallery.slides.length || !gallery.note.trim() || sensitive(gallery.note)) {
      add('阻止', p.id, 'image.gallery', '图库为空或演示说明缺失、含敏感信息');
    }
    for (const [file, caption] of gallery.slides) {
      if (!caption.trim() || sensitive(caption)) add('阻止', p.id, 'image.caption', '截图缺少说明或说明含有敏感内容');
      reference('images/' + gallery.folder + '/' + file, p.id, '页面资源');
      images++;
    }
  }
  for (const role of ['all', 'algorithm', 'product', 'development']) {
    const list = ranking.recommendations(projects, role);
    for (const p of list) {
      views++;
      const { sections } = story.buildStory(p, role);
      const chapters = new Map(sections.map(s => [s.chapter, s.items]));
      const rows = credits.projectCredits({ ...p, sections }, role);
      if (chapters.size !== sections.length || rows.some(row => row.entries.some(e => e.chapter && !chapters.get(e.chapter)?.[e.index]))) {
        add('阻止', p.id, 'route.chapter', '章节或个人贡献定位无效');
      }
      const related = ranking.relatedProjects(p, role, list);
      if (related.some(r => r.candidate.id === p.id || !list.includes(r.candidate))) {
        add('阻止', p.id, 'route.related', '关联推荐指向自身或当前岗位不可见的项目');
      }
    }
  }
  return { issues, assets, links, images, views };
}

export function auditSite(root, projects) {
  const tracked = new Set(execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0'));
  const index = readFileSync(join(root, 'index.html'), 'utf8');
  const { assets, links, issues, images, views } = siteReferences(projects, index);
  for (const file of ['js/i18n/english.js', 'robots.txt', 'sitemap.xml', 'images/common/share.png']) assets.add(file);
  const canonical = index.match(/rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical || !index.includes('property="og:url" content="' + canonical + '"') ||
      !index.includes('property="og:image" content="' + canonical + 'images/common/share.png"')) {
    issues.push({ level: '阻止', id: 'site', code: 'share.url', message: '分享地址或预览图与首页网址不一致' });
  }
  if ([...tracked].some(file => /^(?:updates\/|\.wrangler\/|\.vs\/|reports\/publication-check\.md$)|(?:^|\/)\.env(?:\.|$)/i.test(file))) {
    issues.push({ level: '阻止', id: 'site', code: 'privacy.tracked', message: 'Git 已跟踪原始报告、编辑器缓存、环境配置或本地检查结果' });
  }
  for (const path of tracked) {
    if (/^pages\/[^/]+\.html$/.test(path)) assets.add(path);
  }
  for (const file of assets) {
    let problem;
    if (!tracked.has(file)) problem = '未纳入 Git 或路径大小写不符';
    else {
      try {
        const data = readFileSync(join(root, file));
        if (!validAsset(file, data)) problem = '为空或文件格式不符';
        else if (file === 'images/common/share.png' && (data.readUInt32BE(16) !== 1200 || data.readUInt32BE(20) !== 630)) {
          problem = '预览图尺寸与分享信息不一致';
        } else if (file === 'robots.txt' && !data.toString().includes('Sitemap: ' + canonical + 'sitemap.xml') ||
                   file === 'sitemap.xml' && !data.toString().includes('<loc>' + canonical + '</loc>')) {
          problem = '站点地图与首页网址不一致';
        }
        if (file.startsWith('pages/') && file.endsWith('.html')) {
          const targets = [...data.toString().matchAll(/(?:url=|href="|location\.replace\(')\.\.\/index\.html#\/([^"'?]*)/g)];
          const route = targets[0]?.[1];
          if (targets.length !== 3 || targets.some(m => m[1] !== route)
              || !['', 'about', 'portfolio', ...projects.map(p => 'project-' + p.id)].includes(route)) {
            problem = '旧版入口的自动跳转与手动链接不一致，或目标已失效';
          }
        }
      } catch { problem = '缺失或无法读取'; }
    }
    if (problem) issues.push({ level: '阻止', id: 'site', code: 'asset.invalid', message: file + ' ' + problem });
  }
  return { issues, links, images, views, assets: assets.size };
}

// Probe only maintained site links, never a URL from a progress report.
export async function probeLinks(links, request = fetch) {
  return Promise.all(links.map(async ({ id, label, url }) => {
    let status = '连接失败';
    try {
      const response = await request(url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(8000) });
      status = response.status;
    } catch { /* Network failures are review items, never proof a project was removed. */ }
    return { id, label, status, ok: status >= 200 && status < 300 };
  }));
}
