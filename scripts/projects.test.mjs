import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planUpdates, parseReport } from './projects.mjs';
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
  assert.deepEqual(recommendations([project], 'algorithm')[0].tags.includes('模型训练'), false);
  assert.equal(JSON.stringify(project), before);
});

test('报告里的表格修改直接反映到卡片和详情，一份数据支持四种视角', () => {
  const report = sample + '\n## 验证结果\n| 改进项 | 结果 | 范围 |\n|---|---|---|\n| 跟谱响应 | 95 毫秒 | 回放 |';
  const p = parseReport('Pianote.md', report);
  for (const role of ['all','algorithm','product','development']) {
    const list = recommendations([empty, p], role);
    assert.equal(list.length, 2);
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
