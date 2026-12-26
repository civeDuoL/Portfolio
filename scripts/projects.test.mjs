import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dataPath, planUpdates, parseReport, publicationReport, rankingChanges } from './projects.mjs';
import { auditProjects } from './quality.mjs';
import { probeLinks, siteReferences, validAsset } from './site-check.mjs';
import ranking from '../js/projects/perspectives.js';
import story from '../js/projects/project-story.js';
import credits from '../js/projects/project-credits.js';
import cards from '../js/projects/project-cards.js';
import charts from '../js/projects/project-charts.js';
import matcher from '../js/jobs/job-match.js';
import routes from '../js/site/routes.js';

const { recommendations, relatedProjects } = ranking;
const { buildStory } = story;
const { projectCredits } = credits;
const { cardContent } = cards;
const { reportChart } = charts;
const { jobRequirements, matchJob, prioritizeProjects } = matcher;
const sample = `# 临时项目｜本地示例
阶段：原型
## 项目简介
一个用来演示报告解析的项目。
## 产品设计
- **快速录入** 用户访谈后调整了交互设计。
## 工程实现
- **发布** 完成应用部署与性能优化，支持离线运行。
## 下一步
未来计划进行模型训练与消融实验。
## 内部核对资料
不可公开
## 作品集素材
素材建议
<!-- 隐藏注释 -->
`;
const empty = parseReport('Other.md', '# Other\n## 项目简介\n一份简单的项目说明。');

const today = '2026-12-25';
const example = { ...empty, date: today, credits: [{ label: '个人贡献', text: '设计界面' }] };

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const generated = read(dataPath);
const publishedProjects = JSON.parse(generated.slice(generated.indexOf('[')).trim().replace(/;$/, ''));
const resolve = hash => routes.resolveRoute(hash, publishedProjects, recommendations, prioritizeProjects);

test('首页和个人介绍只保留语言，不依赖岗位排序或定制参数', () => {
  for (const path of ['', 'about']) {
    const hash = '#/' + path + '?focus=development&pick=bbhf&chapter=progress&work=demo&lang=en';
    const view = routes.resolveRoute(hash, publishedProjects, assert.fail, assert.fail);
    assert.deepEqual(view, { page: path || 'home', route: path, english: true });
    assert.equal(routes.formatRoute(path, view), '#/' + path + '?lang=en');
    assert.equal(routes.formatRoute(path, {role:'algorithm', order:'amt', chapter:'results'}), '#/' + path);
  }
});

test('项目列表保留适用的优先项目，只有详情可以携带贡献和章节定位', () => {
  const view = resolve('#/portfolio?focus=development&pick=amt.bbhf.bbhf&chapter=progress&lang=en');
  assert.equal(view.list[0].id, 'bbhf');
  assert.equal(routes.formatRoute(view.route, view), '#/portfolio?focus=development&pick=bbhf&lang=en');
  const hash = '#/project-pianote?focus=algorithm&pick=pianote&chapter=results&work=demo&lang=en';
  const detail = resolve(hash);
  assert.equal(routes.formatRoute(detail.route, detail), hash);
});

test('失效岗位回到综合详情，无法识别的项目回到固定首页', () => {
  const view = resolve('#/project-rizhi?focus=algorithm&pick=amt&chapter=development');
  assert.equal(routes.formatRoute(view.route, view), '#/project-rizhi?chapter=development');
  for (const path of ['project-missing', '%zz']) {
    assert.deepEqual(resolve('#/' + path + '?focus=product'), resolve('#/'));
  }
});

test('首页加载生成脚本输出的项目数据', () => {
  assert.ok(read('index.html').includes(`<script src="${dataPath}"></script>`));
});

test('正式首页、分享预览、结构化数据和站点地图使用统一公开地址', () => {
  const url = 'https://portfolio-9c6.pages.dev/';
  const html = read('index.html');
  const profile = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(profile.url, url);
  assert.equal(profile.mainEntity['@type'], 'Person');
  assert.ok(html.includes('rel="canonical" href="' + url + '"'));
  assert.ok(html.includes('property="og:image" content="' + url + 'images/common/share.png"'));
  assert.ok(read('robots.txt').includes('Sitemap: ' + url + 'sitemap.xml'));
  assert.ok(read('sitemap.xml').includes('<loc>' + url + '</loc>'));
  assert.ok(!read('sitemap.xml').includes('#/'));
});

test('分享资源拒绝空图或缺少地址的站点地图', () => {
  assert.equal(validAsset('share.png', Buffer.alloc(0)), false);
  assert.equal(validAsset('sitemap.xml', Buffer.from('<urlset/>')), false);
  assert.equal(validAsset('robots.txt', Buffer.from('User-agent: *')), false);
});
const results = (...items) => ({ ...example, sections: [{ kind: 'results', title: '验证结果', items }] });
const findings = (p, previous = []) => auditProjects([p], previous, today).map(i => i.code);

test('联系方式、内部标记和凭据不会进入公开项目或检查报告', () => {
  for (const value of ['name@example.invalid', '138 0000 0000', '仅供内部', 'api_key=example', 'Bearer ABC123456']) {
    assert.throws(() => parseReport('Demo.md', sample + '\n## 软件开发\n' + value), /敏感信息/);
    assert.doesNotThrow(() => parseReport('Demo.md', sample + value));
  }
  const plan = planUpdates([], ['name@example.invalid_2026-12-25_有更新.md'], () => sample);
  const report = publicationReport({ plan, published: [], today, site: siteReferences([], '') });
  assert.equal(report.blocked, 1);
  assert.doesNotMatch(report.markdown, /name|example.invalid/);
});

test('日期与项目身份检查区分阻止和提醒，时效按内容日期计算', () => {
  assert.deepEqual(findings(example), []);
  assert.ok(findings(empty).includes('date.unknown'));
  assert.deepEqual(findings({ ...example, date: '2026-02-29' }), ['date.invalid']);
  assert.deepEqual(findings({ ...example, reportDate: '2026-12-26' }), ['date.invalid']);
  assert.deepEqual(findings({ ...example, reportDate: '2026-12-24' }), ['date.order']);
  const old = { ...example, date: '2026-10-25', reportDate: today };
  assert.equal(auditProjects([old], [], today)[0].level, '复核');
  assert.deepEqual(findings({ ...old, date: '2026-10-26' }), []);
  assert.ok(auditProjects([example, { ...example, id: 'new' }], [], today).some(i => i.code === 'identity'));
});

test('仅计划不能充当结果，实测与限制并列只提醒，下一步不算成果', () => {
  assert.deepEqual(findings(results({ text: '计划训练第二组模型。' })), ['result.plan']);
  assert.deepEqual(findings(results({ text: '实测 10 次，尚未验证长音频。' })), ['result.boundary']);
  assert.deepEqual(findings({ ...example, sections: [{ kind: 'limits', items: [{ text: '计划训练模型。' }] }] }), []);
  assert.ok(findings({ ...example, status: '已发布', intro: '尚未发布' }).includes('fact.release'));
});

test('分工冲突、归属变化与缺失分开记录', () => {
  assert.ok(findings(empty).includes('credit.missing'));
  const p = { ...example, credits: [...example.credits, { label: '第三方技术', text: '设计界面' }] };
  assert.deepEqual(findings(p, [example]), ['credit.conflict', 'credit.changed']);
  assert.deepEqual(findings({ ...example, credits: [{ label: '个人贡献', text: '计划开发模型' }] }), ['credit.pending']);
});

test('起音 F1 对照校验实验条件、范围和正文百分点变化', () => {
  const table = [['模型', '原录音起音 F1', '强混响起音 F1'], ['A0', '90%', '70%'], ['A1', '89%', '72%']];
  const text = '验证集上固定阈值，容差 50 毫秒。强混响条件下的起音 F1 提高了 2 个百分点，原录音上下降了 1 个百分点。';
  assert.deepEqual(findings(results({ table }, { text })), []);
  assert.ok(findings(results({ table })).includes('metric.conditions'));
  table[2][2] = '102%';
  const codes = findings(results({ table }, { text }));
  assert.ok(codes.includes('fact.delta') && codes.includes('metric.range'));
});

test('检索分母、包体缩减和同名指标数值不一致可定位，非标准图表保留原表', () => {
  const table = [['题组', '关键词检索', '混合检索'], ['甲', '1/2', '1/3'], ['乙', '3/2', '1/2']];
  const codes = findings(results({ table }, { text: '前三篇命中' }));
  assert.ok(codes.includes('metric.denominator') && codes.includes('metric.count'));
  assert.ok(findings(results({ table: [['改进项', '验证结果', '测量范围'],
    ['包体', '从 100 MiB 缩至 60 MiB，减少 30%', '同一平台']] })).includes('fact.size'));
  assert.deepEqual(findings(results({ table: [['指标', '耗时'], ['编译', '4 秒'], ['编译', '6 秒']] })), ['fact.duplicate']);
  const custom = results({ table: [['改进项', '验证结果', '测量范围'], ['占用', '节省 8 MB', '运行中']] });
  assert.deepEqual(auditProjects([custom], [], today).map(i => i.level), ['复核']);
});

test('错链、危险路径、图注与版本检查不依赖浏览器', () => {
  const gallery = { folder: 'sample', note: 'v1.0', slides: [['one.png', '']] };
  const site = siteReferences([{ ...example, status: 'v2.0' }],
    '<a href="#/project-missing"></a><img src="../outside"><a href="https://example.invalid/?token=hidden"></a>',
    { projectArt: new Map(), projectIcons: new Set() }, { projectGalleries: new Map([[example.id, gallery]]) });
  for (const code of ['image.fallback', 'image.caption', 'image.version', 'link.invalid', 'route.invalid']) {
    assert.ok(site.issues.some(i => i.code === code));
  }
  assert.equal(site.links.length, 0);
  assert.ok(!site.assets.has('../outside'));
  assert.equal(validAsset('one.png', Buffer.from('missing')), false);
  assert.equal(validAsset('one.svg', Buffer.from('<svg onload="run()"></svg>')), false);
  assert.equal(validAsset('one.svg', Buffer.from('<svg></svg>')), true);
});

test('外链失败与跳转只提示，报告不记录网址或网络错误详情', async () => {
  const links = [200, 301, 404, 0].map(status => ({ id: 'site', label: '项目源码', url: 'https://example.invalid/' + status }));
  const probes = await probeLinks(links, async (url, options) => {
    assert.equal(options.method, 'HEAD');
    assert.equal(options.redirect, 'manual');
    const status = Number(url.split('/').at(-1));
    if (!status) throw new Error('private diagnostic');
    return { status };
  });
  assert.deepEqual(probes.map(p => p.ok), [true, false, false, false]);
  const input = { today, probes, published: [], plan: planUpdates([], [], () => ''), site: siteReferences([], '') };
  const report = publicationReport(input);
  assert.equal(report.blocked, 0);
  assert.match(report.markdown, /复核 3 项/);
  assert.doesNotMatch(report.markdown, /example.invalid|private diagnostic/);
  assert.equal(publicationReport({ ...input, diverged: true }).blocked, 1);
});

test('职位标题优先，混合语言要求去重，明确不需要的技术不计入', () => {
  const { role, skills } = jobRequirements('产品经理\n熟悉 Python、python3、JavaScript、C＃。不要求 Java，无需 C++');
  assert.equal(role, 'product');
  assert.deepEqual(skills.map(s => s.label), ['Python', 'JavaScript', 'C#']);
  assert.equal(jobRequirements('模型训练，实时跟谱').role, 'algorithm');
  assert.equal(jobRequirements('JavaScript、音源分离').role, 'all');
  assert.deepEqual(jobRequirements('Vue.js').skills.map(s => s.label), ['Vue']);
  assert.deepEqual(jobRequirements('招聘信息，地点不限'), { skills: [], role: 'all' });
});

test('只匹配可核对的公开依据，排除计划、缺失能力、示例问题和第三方声明', () => {
  const p = parseReport('test.md', `# 示例
## 项目简介
如何做声部分离？完成离线工具。
## 工程实现
使用 Python 读取文件。未接入 MySQL。计划加入 React。
## 下一步
训练模型。
## 项目分工
- **第三方技术** PyTorch`);
  const { skills } = jobRequirements('Python、MySQL、React、模型训练、PyTorch、声部分离');
  const { rows, missing } = matchJob(recommendations([p], 'all'), skills);
  assert.deepEqual(rows[0].matches, [{ label: 'Python', source: '工程实现', text: '使用 Python 读取文件。' }]);
  assert.equal(missing.length, 5);
});

test('技术栈与实测表格保留来源，具体数据库和测试类型独立匹配', () => {
  const p = parseReport('demo.md', `# 示例
技术栈：SQLite、Unity
## 项目简介
单元测试已通过。
## 验证结果
| 模型 | F1 |
| --- | --- |
| A | 92% |`);
  const { skills } = jobRequirements('真机调试、MySQL、SQLite、F1、Unity、单元测试');
  const { rows, missing } = matchJob([p], skills);
  assert.deepEqual(missing.sort(), ['MySQL','真机调试'].sort());
  assert.equal(rows[0].matches.find(m => m.label === 'SQLite').source, '技术栈');
  assert.match(rows[0].matches.find(m => m.label === 'F1').text, /92%/);
});

test('同分保持岗位顺序，新增项目可以排在前面，无匹配时不产生定制参数', () => {
  const first = { ...empty, id: 'first', intro: '使用 Python。' };
  const second = { ...empty, id: 'second', intro: '使用 Python 和 Python。' };
  const added = { ...empty, id: 'added', intro: '使用 Python 和 Unity。' };
  const list = [empty, first, second, added];
  const { skills } = jobRequirements('Python，Unity，Python');
  const preview = matchJob(list, skills);
  assert.equal(preview.order, 'added.first.second');
  assert.deepEqual(prioritizeProjects(list, preview.order).list, preview.rows.map(r => r.project));
  assert.equal(matchJob(list, jobRequirements('PostgreSQL').skills).order, '');
  assert.deepEqual(matchJob(list, []).rows.map(r => r.project), list);
  assert.equal(list[0], empty);
});

test('定制链接只识别当前视角中现存的 ID，忽略重复、失效与越界项目', () => {
  const list = [{id:'one'}, {id:'two'}, {id:'三'}];
  const result = prioritizeProjects(list, '三.two.deleted.two.amt.unknown');
  assert.deepEqual(result.list.map(p => p.id), ['三', 'two', 'one']);
  assert.equal(result.order, '三.two');
  assert.deepEqual(prioritizeProjects(list, 'missing'), { list, order: '' });
});

test('已发布项目按岗位筛选后再匹配，示例中的关键词不充当技术成果', () => {
  const projects = publishedProjects;
  const by = (role, text) => matchJob(recommendations(projects, role), jobRequirements(text).skills);
  assert.equal(by('development', '微信小程序、真机调试和云函数').rows[0].project.id, 'bbhf');
  assert.equal(by('algorithm', 'Electron、微信小程序').order, '');
  assert.equal(by('product', 'GRU、混合检索').order, '');
  assert.equal(by('algorithm', '音源分离').rows[0].project.id, 'pocket-practice');
  assert.equal(by('algorithm', '向量检索').rows[0].project.id, 'mir-agent');
});

test('日织混合报告只收录核实的发布条目，排除无版本标注的开发测试', () => {
  const report = `# 日织
阶段：Windows v1.4.0 已发布，助手开发中
## 项目简介
本地日程管理。
## 项目进展
- **2026-12-23 · Windows v1.4.0** 支持语音录入。
- **助手开发版** 测试功能。
## 工程实现
- **离线语音** 本地转写。
- **实验** 仅供演示。
## 验证结果
- **桌面回归** 内测结果。
## 下一步
尚未发布。`;
  const p = parseReport('日织.md', report);
  assert.equal(p.date, '2026-12-23');
  assert.equal(p.status, 'Windows v1.4.0 已发布');
  assert.deepEqual(p.sections.map(s => s.kind), ['progress','development']);
  assert.doesNotMatch(JSON.stringify(p), /内测|助手|实验|尚未|演示/);
  assert.throws(() => parseReport('日织.md', report.replaceAll('1.4.0','1.5.0')), /核对/);
  assert.throws(() => parseReport('日织.md', report.replace('本地日程管理','开发版功能')), /核对/);
  assert.equal(parseReport('日织.md', sample.replace('原型', 'Windows v1.5.0 已发布')).status, 'Windows v1.5.0 已发布');
});

test('有谱先验与无谱参照只按方向关联，不生成项目依赖或跨岗位入口', () => {
  const list = recommendations(['Pianote', '低延迟钢琴自动转录', '日织'].map(name =>
    parseReport(name + '.md', sample + '\n## 算法研究\n完成起音识别的模型训练。')), 'all');
  const piano = list.find(p => p.id === 'pianote');
  const [related] = relatedProjects(piano, 'algorithm', list);
  assert.equal(related.candidate.id, 'amt');
  assert.equal(related.type, '主题相关');
  assert.match(related.reason, /有谱先验.*SIT.*无谱参照.*AMT/);
  assert.deepEqual(relatedProjects(piano, 'product', list), []);
});

test('新项目按共同技术匹配，排除计划、无关内容、自己与重复目标', () => {
  const views = recommendations(['A', 'B', 'C', 'D'].map(name =>
    parseReport(name + '.md', sample + '\n## 算法研究\n使用混合检索。')), 'all');
  const [a, b] = views;
  const [planned] = recommendations([parseReport('Plan.md', sample + '\n## 工程实现\n计划加入混合检索。')], 'all');
  assert.deepEqual(relatedProjects(a, 'all', [a, planned]), []);
  const matches = relatedProjects(a, 'all', [b, ...views]);
  assert.deepEqual(matches.map(r => r.candidate.id), ['b', 'c']);
  assert.ok(matches.every(r => r.type === '技术相关' && r.reason.includes('混合检索')));
});

test('只有人工核实的依赖优先于一般关联，同一目标只出现一次', () => {
  const list = recommendations(['A','B','C'].map(name => parseReport(name + '.md', sample)), 'all');
  const pairs = [
    { ids: ['a','b'], type: '主题相关', reason: '共同主题' },
    { ids: ['a','c'], type: '主题相关', reason: '共同主题' },
    { ids: ['a','c'], type: '已核实依赖', reason: 'A 引用了 C。' }
  ];
  assert.deepEqual(relatedProjects(list[0], 'all', list, pairs).map(r => r.reason), ['A 引用了 C。','共同主题']);
});

test('自动发现新项目，文件名换日期时保持链接，更新后重排', () => {
  const file = '新项目_2026-12-19_有更新.md';
  const [project] = planUpdates([], [file], () => sample).projects;
  assert.equal(project.id, '新项目');
  assert.equal(project.id, parseReport('新项目_2026-12-20_无更新.md', sample).id);
  const other = parseReport('Base.md', '# Base\n## 项目简介\n实现了混合检索。');
  const original = [other, project];
  assert.equal(recommendations(original, 'algorithm')[0].id, 'base');
  const plan = planUpdates(original, ['新项目_2027-01-01_有更新.md'],
    () => sample + '\n## 算法研究\n完成模型训练和实验评估，对比召回率。');
  assert.equal(recommendations(plan.projects, 'algorithm')[0].id, '新项目');
  assert.equal(plan.projects[0], other);
  assert.ok(rankingChanges(original, plan.projects).some(s => s.startsWith('算法研究前三名')));
  assert.deepEqual(rankingChanges(original, original), []);
});

test('仅打开新报告，跳过两种无更新标记、旧报告、已发布报告和其他文件', () => {
  const published = [{ ...empty, date: '2026-12-10', reportDate: '2026-12-18' }];
  const files = ['Other_2026-12-18_有更新.md', 'Other_2026-12-15_有更新.md',
    'A_2027-01-01_没有更新.md', 'B_2027-01-01_无更新.md', 'C.md', '新项目_2027-01-01_有更新.md'];
  const opened = [];
  const read = file => { opened.push(file); return sample; };
  const result = planUpdates(published, files, read);
  assert.deepEqual(opened, ['新项目_2027-01-01_有更新.md']);
  assert.equal(result.projects.length, 2);
  assert.deepEqual(result.conflicts, []);
  assert.deepEqual(planUpdates(result.projects, files, read).changed, []);
  assert.equal(opened.length, 1);
  assert.deepEqual(planUpdates(published, [], read).projects, published);
});

test('检查日期和内部记录变化不触发发布，冲突及不完整报告不覆盖旧内容', () => {
  const original = [parseReport('Demo.md', sample)];
  const file = 'Demo_2027-01-01_有更新.md';
  const same = planUpdates(original, [file], () => sample.replace('阶段：原型', '阶段：原型\n最近内容更新于 2027-01-01').replace('隐藏注释', '新记录'));
  assert.deepEqual(same.changed, []);
  assert.deepEqual(same.projects, original);
  const duplicate = planUpdates(original, [file, 'Demo_2027-01-15_有更新.md'], () => assert.fail());
  assert.match(duplicate.conflicts[0], /多份/);
  const incomplete = planUpdates(original, [file], () => sample.split('## 工程实现')[0]);
  assert.match(incomplete.conflicts[0], /缺少原有章节/);
  assert.deepEqual(incomplete.projects, original);
  const bad = planUpdates(original, ['Demo_2027-02-31_有更新.md'], () => assert.fail());
  assert.match(bad.conflicts[0], /日期无效/);
});

test('日期和项目链接独立，内层标题不能把核对资料带回公开区', () => {
  const file = 'ScoreTandem_2027-01-15_有更新.md';
  const plan = planUpdates([], [file], () => sample + '\n### 验证结果\n私有结果');
  assert.equal(plan.projects[0].id, 'pocket-practice');
  assert.doesNotMatch(JSON.stringify(plan.projects), /私有结果/);
  assert.equal(plan.projects[0].reportDate, '2027-01-15');
});

test('跳过非公开内容，拦截公开区的本机路径和不完整输入', () => {
  const p = parseReport('Demo.md', sample);
  assert.doesNotMatch(JSON.stringify(p), /不可公开|素材建议|隐藏注释/);
  assert.throws(() => parseReport('Demo.md', sample + '\n## 本期进展\nD:/private/source'), /内部路径/);
  assert.throws(() => parseReport('Demo.md', '# 无内容'), /项目简介/);
  assert.throws(() => parseReport('Demo.md', sample + '\n## 验证结果\n| 项目 | 数值 |'), /表格/);
});

test('视角独立改变正文和摘要，未来计划不计分，源对象不变', () => {
  const project = parseReport('Demo.md', sample);
  const before = JSON.stringify(project);
  for (const role of ['product', 'development']) {
    const [view] = recommendations([empty, project], role);
    assert.equal(view.sections[0].kind, role);
    assert.equal(view.highlight.kind, role);
    assert.equal(view.sections.at(-1).kind, 'limits');
  }
  assert.deepEqual(recommendations([project], 'algorithm'), []);
  assert.equal(recommendations([project], 'all')[0].tags.includes('模型训练'), false);
  assert.equal(JSON.stringify(project), before);
});

test('报告里的表格修改直接反映到卡片和详情，一份数据支持四种视角', () => {
  const report = sample + '\n## 算法研究\n实现流式谱面对齐。\n## 验证结果\n| 改进项 | 结果 | 范围 |\n|---|---|---|\n| 跟谱响应 | 95 毫秒 | 回放 |';
  const p = parseReport('Pianote.md', report);
  for (const role of ['all','algorithm','product','development']) {
    const list = recommendations([empty, p], role);
    assert.equal(list.length, role === 'all' ? 2 : 1);
    const view = list.find(x => x.id === 'pianote');
    assert.ok(JSON.stringify(view.sections).includes('95 毫秒'));
    if (role === 'algorithm' || role === 'all') assert.match(view.highlight.text, /95 毫秒。回放/);
  }
});

test('卡片读取最新起音 F1 表格，同时保留原录音、验证范围和阈值条件', () => {
  const input = sample + '\n## 本期进展\n在 MAESTRO 的 9 首验证曲上进行配对评估。\n## 实验结果\n| 模型 | 原录音起音 F1 | 强混响起音 F1 |\n| A0 基础模型 | 65% | 41% |\n| A1 混响增强模型 | 64% | 44% |\n在各自选定的阈值下，结果有所变化。';
  const read = raw => cardContent(recommendations([parseReport('amt.md', raw)], 'algorithm')[0], 'algorithm');
  assert.equal(read(input).metric.value, '41% → 44%');
  assert.match(read(input).metric.scope, /9 首验证曲.*阈值.*65%.*64%/);
  assert.equal(read(input.replace('44%', '47%')).metric.value, '41% → 47%');
  assert.equal(read(input.replace('验证曲', '录音')).metric, undefined);
  assert.equal(read(input.replace('各自选定的阈值', '相同阈值')).metric, undefined);
});

test('Pianote 根据岗位切换延迟、包体与产品功能，数字和测量口径同时呈现', () => {
  const input = sample + '\n## 算法研究\n实现流式谱面对齐。\n## 本期进展\n练习报告汇总节奏偏差。\n## 验证结果\n| 改进项 | 验证结果 | 测量范围 |\n| 跟谱响应 | 中位延迟从约 170 毫秒降至约 99 毫秒 | 未计入画面显示 |\n| Windows 预览包 | 从 100 MiB 缩至 75 MiB，减少 25% | 仅预览包 |';
  const p = parseReport('Pianote.md', input);
  const read = role => cardContent(recommendations([p], role)[0], role);
  assert.equal(read('algorithm').metric.value, '约 170 → 约 99 毫秒');
  assert.equal(read('all').metric.scope, '未计入画面显示');
  assert.equal(read('development').metric.value, '减少 25%');
  assert.match(read('development').metric.scope, /100 MiB → 75 MiB.*仅预览包/);
  assert.equal(read('product').metric, undefined);
  assert.match(read('product').result.text, /练习报告/);
});

test('检索卡片只有在题组与命中定义齐全时强调对照数据', () => {
  const input = sample + '\n## 验证结果\n排名前三的论文中至少一篇属于预期类别。\n| 题组 | 关键词检索 | 混合检索 |\n| 口语改写 | 1/5 | 3/5 |\n前两组题参与过调试。';
  const read = raw => cardContent(recommendations([parseReport('MIR-Agent.md', raw)], 'algorithm')[0], 'algorithm');
  assert.equal(read(input).metric.value, '1/5 → 3/5');
  assert.match(read(input).metric.scope, /参与过调试/);
  assert.equal(read(input.replace('前两组题参与过调试。', '')).metric, undefined);
});

test('图标卡片从单份报告提取副标题和简介，按岗位选择简短重点', () => {
  const project = parseReport('Demo.md', '# Demo｜本地工具\n## 项目简介\nDemo 支持离线记录。\n## 工程实现\n使用 JavaScript 开发页面组件。');
  const card = role => cardContent(recommendations([project], role)[0], role);
  assert.equal(card('all').short, '本地工具');
  assert.equal(card('all').description, '支持离线记录。');
  assert.equal(card('development').description, '使用 JavaScript 开发页面组件。');
  assert.equal(project.intro, 'Demo 支持离线记录。');
});

test('研究方案、新项目及没有日期和成果的简介均可生成卡片，不捏造数值', () => {
  const p = parseReport('Demo.md', '# 示例｜短简介\n阶段：实验设计\n## 项目简介\n研究检索策略。\n## 本期进展\n设计了对照实验。比较 3 种策略。');
  const card = cardContent(recommendations([p], 'all')[0], 'all');
  assert.equal(card.short, '短简介');
  assert.equal(card.result.title, '研究方案');
  assert.equal(card.metric, undefined);
  const minimal = cardContent(recommendations([empty], 'all')[0], 'all');
  assert.equal(minimal.short, empty.intro);
  assert.equal(minimal.result, undefined);
  assert.equal(minimal.metric, undefined);
});

test('起音图表按原表更新，正负变化用百分点，原始精度和表格不变', () => {
  const table = [['模型', '原录音起音 F1', '强混响起音 F1'], ['旧', '50.00%', '12.08%'], ['新', '49.88%', '15.6%']];
  const copy = structuredClone(table);
  const { groups } = reportChart(table);
  assert.deepEqual(groups.map(g => g.change), ['-0.12 个百分点', '+3.52 个百分点']);
  assert.deepEqual(groups[0].bars[0], { label: '旧', text: '50.00%', width: 50 });
  assert.deepEqual(table, copy);
  table[2][1] = '50%';
  assert.equal(reportChart(table).groups[0].change, '持平');
  table[2][1] = '105%';
  assert.equal(reportChart(table), undefined);
});

test('检索图按每组分母绘制，零命中保留，不比较不同题量和异常比例', () => {
  const table = [['题组', '关键词检索', '混合检索'], ['甲', '0/5', '2/5'], ['乙', '6/8', '4/8']];
  const { groups } = reportChart(table);
  assert.deepEqual(groups.flatMap(g => g.bars.map(bar => bar.width)), [0, 40, 75, 50]);
  assert.equal(groups[1].change, '少命中 2 题');
  for (const bad of ['3/6', '8/5', '0/0', '']) {
    table[1][2] = bad;
    assert.equal(reportChart(table), undefined);
  }
});

test('不同单位分开比较，保留区间、约数、零值和原测试条件', () => {
  const table = [['改进项', '验证结果', '测量范围'],
    ['延迟', '中位延迟从约 90–100 毫秒降至约 60 毫秒', '仅分析进程'],
    ['误触发', '从 10–11 次降至 0 次', '合成样本'],
    ['体积', '从 1,200 MiB 缩至 600 MiB，减少 50%', '仅预览包']];
  const { groups } = reportChart(table);
  assert.equal(groups[0].bars[0].solid, 90);
  assert.equal(groups[0].bars[1].text, '约 60 毫秒');
  assert.deepEqual(groups.map(g => g.bars[1].width), [60, 0, 50]);
  assert.deepEqual(groups.map(g => g.scope), table.slice(1).map(row => row[2]));
  table[1][1] = '从 100 毫秒降至 60 次';
  assert.equal(reportChart(table), undefined);
});

test('未识别的表格、缺失的测量范围和错误区间只保留原始数据表', () => {
  assert.equal(reportChart([['指标','方案 A','方案 B'],['得分','1','2']]), undefined);
  const header = ['改进项', '验证结果', '测量范围'];
  assert.equal(reportChart([header, ['延迟','从 90 毫秒降至 60 毫秒','']]), undefined);
  assert.equal(reportChart([header, ['干扰','从 3–1 次降至 0 次','测试']]), undefined);
  assert.equal(reportChart([header, ['干扰','从 0 次降至 0 次','测试']]), undefined);
});

test('既有链接保持兼容，生成文件不包含内部资料', () => {
  assert.equal(parseReport('ScoreTandem_2026-12-18_有更新.md', sample).id, 'pocket-practice');
  assert.doesNotMatch(generated, /内部核对|项目根目录|项目内核对|项目更名|素材建议|\.md\b|进度基线|SHA-256/);
});

test('计划、否定和限制仍在详情中显示，不因技术词获得能力标签或占据摘要', () => {
  const report = '# 演示\n## 项目简介\n尚无功能原型。\n## 工程实现\n- **部署** 尚未完成部署。\n- 计划加入单元测试。\n- 支持本地存储。';
  const p = parseReport('Demo.md', report);
  const [view] = recommendations([p], 'development');
  assert.deepEqual(view.tags, ['本地数据']);
  assert.equal(view.highlight.text, '支持本地存储。');
  assert.equal(view.sections[0].items.length, 3);
});

test('不同岗位下的章节地址不受重排影响，同类章节可单独分享', () => {
  const p = parseReport('Demo.md', sample + '\n## 技术架构\n完成后端接口开发。\n## 算法研究\n实现流式转录。');
  const links = role => recommendations([p], role)[0].sections.map(s => [s.title, s.chapter]).sort();
  assert.deepEqual(links('development'), links('product'));
  assert.deepEqual(links('all'), links('algorithm'));
  assert.equal(new Set(links('product').map(([, id]) => id)).size, p.sections.length);
});

test('设计中的方案与示例一并展示，不把用户研究方案算作验证完成', () => {
  const report = '# 示例\n阶段：实验设计\n## 项目简介\n研究推荐交互。\n## 本期进展\n设计了对照实验。比较两种交互的点击率。\n尚无可展示的原型。';
  const [view] = recommendations([parseReport('Demo.md', report)], 'product');
  assert.ok(view.tags.includes('实验设计'));
  assert.ok(!view.tags.includes('产品验证'));
  assert.equal(view.highlight.text, '设计了对照实验。比较两种交互的点击率。');
});

test('代码块内的标题和未闭合代码块不进入公开数据', () => {
  const p = parseReport('Demo.md', sample + '\n~~~md\n## 验证结果\n非公开样例\n~~~\n## 本期进展\n完成发布。\n```\n仅供内部复核');
  assert.doesNotMatch(JSON.stringify(p), /非公开样例|仅供内部复核/);
  assert.match(JSON.stringify(p), /完成发布/);
});

test('已明确的项目方向不受其他方向的关键词或排名加分影响', () => {
  const rich = sample + '\n## 算法研究\n训练模型并完成实验评估。';
  const projects = ['日织', '幸福肥拜拜', 'MIR-Agent', '低延迟钢琴自动转录'].map(name => parseReport(name + '.md', rich));
  const ids = role => recommendations(projects, role).map(p => p.id).sort();
  assert.deepEqual(ids('all'), ['amt', 'bbhf', 'mir-agent', 'rizhi']);
  assert.deepEqual(ids('algorithm'), ['amt', 'mir-agent']);
  assert.deepEqual(ids('product'), ['bbhf', 'rizhi']);
  assert.deepEqual(ids('development'), ['bbhf', 'mir-agent', 'rizhi']);
});

test('新增项目按实际内容进入相关视角，弱关联和无关项目只进综合', () => {
  const weak = parseReport('Weak.md', '# 练习记录\n## 项目简介\n生成报告。\n## 下一步\n实现模型训练并开发客户端。');
  const strong = parseReport('Strong.md', '# 检索\n## 项目简介\n实现混合检索，测量召回率。');
  const items = [empty, weak, strong];
  assert.equal(recommendations(items, 'all').length, 3);
  assert.deepEqual(recommendations(items, 'algorithm').map(p => p.id), ['strong']);
  assert.deepEqual(recommendations(items, 'product'), []);
  assert.deepEqual(recommendations(items, 'development'), []);
});

test('全部已发布视角复用来源内容、表格和章节地址，调整顺序不改变原报告', () => {
  const projects = publishedProjects;
  const before = JSON.stringify(projects);
  for (const role of ['all', 'algorithm', 'product', 'development']) {
    for (const view of recommendations(projects, role)) {
      const source = projects.find(p => p.id === view.id);
      const { sections } = buildStory(view, role);
      assert.equal(sections.length, source.sections.length);
      assert.deepEqual(sections.map(s => s.chapter), view.sections.map(s => s.chapter));
      for (const section of sections) {
        assert.ok(section.heading && section.label);
        const original = view.sections.find(s => s.chapter === section.chapter);
        const contents = items => items.map(i => JSON.stringify([i.title, i.text, i.table])).sort();
        assert.deepEqual(contents(section.items), contents(original.items));
        for (const item of section.items.filter(i => i.aside)) {
          assert.ok(item.main + item.aside.text === item.text || item.aside.text + item.main === item.text);
        }
        for (const item of section.items.filter(i => i.blocks)) {
          const sentences = item.text.split(/(?<=[。！？])/u).filter(Boolean).sort();
          assert.deepEqual(item.blocks.flatMap(b => b.text.split(/(?<=[。！？])/u)).filter(Boolean).sort(), sentences);
        }
      }
    }
  }
  assert.equal(JSON.stringify(projects), before);
});

test('独立完成的工作与所用技术分开，按岗位定位到重排后的原文和测量表', () => {
  // Scheduled updates may replace these examples or add an explicit contribution section.
  const projects = [
    parseReport('amt.md', sample + '\n## 本期进展\n训练两个短窗单向 GRU 模型。\n接入预训练的 RTT。\n在 MAESTRO 的验证曲上进行配对评估。'),
    parseReport('MusicSearch.md', sample + '\n## 算法研究\n阅读相关论文。\n设计了对照实验。'),
    parseReport('Pianote.md', sample + '\n## 本期进展\n- **自由练习** 麦克风采音后，本机 Python 进程用 MatchMaker 将演奏与曲谱对齐。分段循环和单手提示。\n## 验证结果\n| 内容 | 结果 |\n| 跟谱响应 | 中位延迟降至目标值 |')
  ];
  const rows = (id, role) => {
    const p = recommendations(projects, role).find(p => p.id === id);
    const { sections } = buildStory(p, role);
    return projectCredits({ ...p, sections }, role);
  };
  const [work, tools] = rows('amt', 'algorithm');
  assert.equal(work.label, '独立完成');
  assert.match(work.entries[0].text, /GRU/);
  assert.doesNotMatch(JSON.stringify(work), /RTT|MAESTRO/);
  assert.deepEqual(tools.entries.map(i => i.text), ['RTT 预训练模型', 'MAESTRO 验证曲']);
  const [research, sources] = rows('musicsearch', 'algorithm');
  assert.equal(sources.label, '参考资料');
  assert.equal(research.entries[0].text, '对照实验设计');
  assert.doesNotMatch(JSON.stringify(research), /实验结果|原型实现/);
  assert.equal(rows('pianote', 'product')[0].entries[0].text, '分段练习与单手提示');
  const perf = rows('pianote', 'algorithm')[0].entries.find(i => i.text === '跟谱延迟优化');
  assert.equal(perf.chapter, 'results');
  assert.equal(perf.index, 0);
  assert.equal(rows('pianote', 'development')[0].entries[0].text, '采音与分析进程对接');
});

test('新项目、失去依据的旧项目、协作和计划不能自动获得独立完成标注', () => {
  const rows = (id, body) => {
    const p = parseReport(id + '.md', '# 示例\n## 项目简介\n检索。\n' + body);
    return projectCredits(recommendations([p], 'all')[0], 'all');
  };
  const text = '训练两个短窗单向 GRU 模型。';
  assert.deepEqual(rows('New', '## 本期进展\n' + text), []);
  assert.deepEqual(rows('amt', '## 本期进展\n重新设计了实验。'), []);
  assert.deepEqual(rows('amt', '## 下一步\n' + text), []);
  assert.deepEqual(rows('amt', '## 本期进展\n尚未' + text), []);
  assert.deepEqual(rows('amt', '## 本期进展\n计划' + text), []);
  assert.deepEqual(rows('amt', '## 本期进展\n团队' + text), []);
});

test('单份报告显式分工优先，外部贡献不改变推荐岗位、标签、摘要和章节地址', () => {
  const base = '# 示例\n## 项目简介\n项目示例。\n## 本期进展\n训练两个短窗单向 GRU 模型。';
  const original = parseReport('amt.md', base);
  const p = parseReport('amt.md', base + '\n## 项目分工\n- **个人贡献** 撰写评测记录。\n- **协作分工** 同事完成模型训练。\n- **第三方技术** Electron 客户端、数据库、服务端 API。\n## 内部核对资料\n禁止公开');
  const [view] = recommendations([p], 'all');
  const { credits, ...rest } = view;
  assert.deepEqual(rest, recommendations([original], 'all')[0]);
  assert.deepEqual(projectCredits(view, 'all').map(row => row.label), ['个人贡献', '协作分工', '第三方技术']);
  assert.doesNotMatch(JSON.stringify(credits), /禁止公开/);
  const next = parseReport('New.md', sample + '\n## 项目分工\n- **独立完成** 用户访谈。');
  assert.equal(projectCredits(next, 'product')[0].entries[0].text, '用户访谈。');
});

test('分工段落丢失、格式错误或包含本机路径时保留已发布版本', () => {
  const p = parseReport('Demo.md', sample + '\n## 项目分工\n- **个人贡献** 设计交互。');
  for (const suffix of ['', '\n## 项目分工\n未标注', '\n## 项目分工\n- **个人贡献** C:/internal']) {
    const result = planUpdates([p], ['Demo_2027-01-01_有更新.md'], () => sample + suffix);
    assert.equal(result.conflicts.length, 1);
    assert.deepEqual(result.projects, [p]);
  }
});

test('研究问题和方法先于结果，限制与计划可分辨且链接保持兼容', () => {
  const p = parseReport('低延迟钢琴自动转录.md', '# 项目\n## 项目简介\n记录起音。\n## 实验结果\n实测数据。\n## 本期进展\n完成配对评估。\n## 下一步与展示边界\n下一步将验证延迟。正式测试尚未运行。');
  const view = recommendations([p], 'algorithm')[0];
  const { sections, question } = buildStory(view, 'algorithm');
  assert.ok(question.endsWith('？'));
  assert.deepEqual(sections.map(s => s.chapter), ['progress', 'results', 'limits']);
  assert.equal(sections[0].items[0].label, '样本与匹配规则');
  assert.deepEqual(sections[2].items[0].blocks.map(b => b.tone), ['boundary','plan']);
});

test('同一份练习报告按岗位从不同问题切入，无额外数据副本', () => {
  const p = parseReport('Pianote.md', sample + '\n## 本期进展\n- **练习流程** 选择曲目。\n- **自由练习** 使用 MatchMaker 跟谱。\n- **原曲演奏** 生成练习报告。');
  const views = ['algorithm','product','development'].map(role => buildStory(recommendations([p], role)[0], role));
  assert.equal(new Set(views.map(v => v.question)).size, 3);
  const methods = views.map(v => v.sections.find(s => s.kind === 'progress'));
  assert.deepEqual(methods.map(s => s.items[0].label), ['谱面对齐', '选曲与准备', '客户端与分析进程']);
  assert.deepEqual(methods.map(s => s.chapter), ['progress','progress','progress']);
});

test('产品视角先展示练习操作，技术补充保留完整原句，改写后无法匹配时保留整段', () => {
  const entry = body => {
    const p = parseReport('Pianote.md', sample + '\n## 本期进展\n- **自由练习** ' + body);
    const view = buildStory(recommendations([p], 'product')[0], 'product');
    return view.sections.find(s => s.kind === 'progress').items[0];
  };
  const split = entry('Unity 负责采音。可以分段练习。');
  assert.equal(split.main, '可以分段练习。');
  assert.equal(split.aside.text, 'Unity 负责采音。');
  const updated = entry('练习时可以切换速度。');
  assert.equal(updated.aside, undefined);
  assert.equal(updated.text, '练习时可以切换速度。');
});

test('带日期的版本记录沿用项目进展标题，不套用旧版的使用流程', () => {
  const p = parseReport('Pianote.md', sample + '\n## 项目进展\n- **2026-01-01 · v1** 记录版本变化。');
  const view = buildStory(recommendations([p], 'product')[0], 'product');
  const progress = view.sections.find(s => s.kind === 'progress');
  assert.equal(progress.label, '项目进展');
  assert.equal(progress.heading, '项目进展');
});

test('新项目按已提供的公开章节展示，没有结果时不生成结果或虚构问题', () => {
  const p = parseReport('New.md', '# New\n## 项目简介\n交互设计。\n## 使用场景\n真实场景。\n## 设计决策\n方案选择。\n## 交互流程\n具体操作。\n## 技术选型\n客户端。\n## 技术难点\n数据导入。\n## 下一步\n计划开展用户测试。');
  for (const role of ['product','development']) {
    const { sections, question } = buildStory(recommendations([p], role)[0], role);
    assert.equal(question, undefined);
    assert.equal(sections[0].heading, role === 'product' ? '使用场景' : '技术选型');
    assert.equal(sections.length, 6);
    assert.ok(!sections.some(s => s.kind === 'results'));
    assert.equal(sections.at(-1).kind, 'limits');
  }
  assert.deepEqual(buildStory(recommendations([empty], 'all')[0], 'all').sections, []);
});
