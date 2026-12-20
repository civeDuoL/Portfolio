import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planUpdates, parseReport, rankingChanges } from './projects.mjs';
import ranking from '../perspectives.js';

const { recommendations } = ranking;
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

test('既有链接保持兼容，生成文件不包含内部资料', () => {
  assert.equal(parseReport('ScoreTandem_2026-12-18_有更新.md', sample).id, 'pocket-practice');
  const generated = readFileSync(new URL('../projects.generated.js', import.meta.url), 'utf8');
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
