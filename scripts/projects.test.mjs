import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { collect, parseReport } from './projects.mjs';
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
  const base = mkdtempSync(join(tmpdir(), 'reports-test-'));
  const folder = join(base, 'updates');
  mkdirSync(folder);
  const file = join(folder, '新项目_2026-12-19_有更新.md');
  writeFileSync(file, sample);
  const [project] = collect(base);
  assert.equal(project.id, '新项目');
  assert.equal(project.id, parseReport('新项目_2026-12-20_无更新.md', sample).id);
  const other = parseReport('Base.md', '# Base\n## 项目简介\n实现了混合检索。');
  const first = () => recommendations([other, ...collect(base)], 'algorithm')[0].id;
  assert.equal(first(), 'base');
  writeFileSync(file, sample + '\n## 算法研究\n完成模型训练和实验评估，对比召回率。');
  assert.equal(first(), '新项目');
  writeFileSync(join(folder, '新项目.md'), sample);
  assert.throws(() => collect(base), /多份报告/);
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
