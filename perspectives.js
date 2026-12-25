// Editorial choices take precedence over incidental words such as "报告" or "交互".
const projectDirections = new Map([
  ['rizhi', ['product', 'development']],
  ['bbhf', ['product', 'development']],
  ['mir-agent', ['algorithm', 'development']],
  ['amt', ['algorithm']]
]);

// A skill counts once per project. Repeating it in a long report never raises its weight.
const signals = {
  algorithm: [
    ['模型训练', /训练两个|训练方案|模型训练|微调|训练模型/, 6],
    ['实验评估', /配对评估|F1|准确率|召回率|评测|消融/, 6],
    ['混合检索', /混合检索|向量排名/, 5],
    ['音频转录', /转录|转写|起音/, 3],
    ['流式处理', /流式|跟谱/, 3],
    ['谱面对齐', /MatchMaker|谱面对齐/, 4],
    ['声部分离', /分轨|声部分离|声像/, 4],
    ['对照实验', /对照实验|阈值|对照样本/, 2],
    ['信息检索', /检索|向量|命中率/, 3],
    ['算法设计', /算法|深度学习|神经网络|推理|预训练/, 2]
  ],
  product: [
    ['需求分析', /用户需求|需求拆解|用户调研|访谈|使用场景|真实需求|查找目标/, 4],
    ['交互设计', /点击|交互|切换|筛选|追问|再次确认|确认前能看到/, 3],
    ['练习反馈', /练习报告|重练|起音偏差/, 5],
    ['流程设计', /练习流程|每日任务|复盘|练习前|离线跟练|工作流|逐项核对再保存/, 4],
    ['体验优化', /减少重复|复用|试听|循环|推荐|提醒|撤销/, 3],
    ['产品验证', /用户测试|可用性测试|用户反馈|试用反馈/, 3],
    ['实验设计', /设计了?对照实验|设计了?用户测试|实验方案设计/, 3],
    ['功能原型', /功能原型|交互原型|可用原型/, 3],
    ['信息呈现', /同步双谱表|瀑布流|报告|定位|原文摘录|页码/, 2],
    ['产品设计', /产品设计|功能设计|数据控制|练习模式|练习方式|自由练习/, 3]
  ],
  development: [
    ['应用交付', /安装程序|部署|发布|打包|预览包/, 5],
    ['客户端', /Electron|Unity|客户端|微信开发者工具/, 4],
    ['本地数据', /本地存储|JSON|MySQL|数据库|本地快照/, 3],
    ['服务端', /云函数|服务端|后端|接口|API|服务器/, 3],
    ['工程测试', /单元测试|真机|验收|集成测试/, 3],
    ['性能优化', /压缩|精简依赖|性能优化|吞吐|并发|延迟/, 3],
    ['数据处理', /解析|导入|合并结果|去重|校验/, 3],
    ['多进程', /本机 Python 进程|多进程|跨进程|IPC/, 3],
    ['长音频处理', /重叠时间窗/, 4],
    ['Python', /Python/i, 2], ['JavaScript', /JavaScript/, 2],
    ['离线运行', /本机演示|离线|本机运行/, 2]
  ]
};

// Keep limitations in the article without treating intended or missing features as achievements.
function evidenceText(text) {
  const pending = /(?:尚无|尚未|还未|暂未|暂不支持|未实现|未完成|未验证|未部署|未发布|下一步|后续计划|计划(?:在|用|做|实现|支持|开展|进行|开发|加入|训练|部署|发布)|拟开发|将(?:在|用|验证|开发|支持|比较|进行|加入|实现))[^。！？；，\n]*/g;
  return text.replace(pending, '');
}

function hasEvidence(item) {
  return Boolean(item.table) || /[\p{L}\p{N}]/u.test(evidenceText(item.text));
}

function evidence(text, role) {
  const present = evidenceText(text);
  return signals[role].filter(([, pattern]) => pattern.test(present));
}

function relevance(text, role) {
  if (role === 'all') return 0;
  return evidence(text, role).reduce((sum, [, , weight]) => sum + weight, 0);
}

function itemText(item) {
  return item.table ? item.table.flat().join(' ') : item.title + ' ' + item.text;
}

function rankProject(project, role, text, sections) {
  const directions = Object.keys(signals);
  const strengths = directions.map(key =>
    relevance(text, key) + (sections.some(s => s.kind === key) ? 5 : 0)
  );
  // A dedicated section or at least five points of role-specific evidence qualifies.
  // General delivery / breadth bonuses can reorder projects but cannot qualify them.
  const roles = projectDirections.get(project.id) || directions.filter((key, i) => strengths[i] >= 5);
  const proof = sections.some(s => s.kind === 'results') ? 3 : 0;
  const delivery = /安装程序|预览版|可本机运行|离线运行|已上线|已发布/.test(evidenceText(text + '\n' + project.status)) ? 4 : 0;
  const demo = /demo|练习型/i.test(project.status) ? 0.65 : 1;
  const breadth = strengths.reduce((sum, n) => sum + Math.min(n, 12), 0);
  const scores = Object.fromEntries(directions.map((key, i) =>
    [key, (strengths[i] * 3 + (strengths[i] ? proof + delivery : 0) + breadth / 20) * demo]
  ));
  scores.all = (breadth + proof + delivery + Math.max(...strengths) / 2) * demo;
  return { score: scores[role], roles };
}

// A method or design needs context before the reader sees its evaluation.
const chapterOrder = {
  all: ['product', 'progress', 'algorithm', 'development', 'results', 'limits'],
  algorithm: ['algorithm', 'progress', 'results', 'product', 'development', 'limits'],
  product: ['product', 'progress', 'results', 'development', 'algorithm', 'limits'],
  development: ['development', 'progress', 'algorithm', 'results', 'product', 'limits']
};

function readingOrder(project, role) {
  const order = chapterOrder[role];
  // Assign links before sorting so a change of perspective keeps the same destination.
  const counts = new Map();
  const named = project.sections.map(section => {
    const count = (counts.get(section.kind) || 0) + 1;
    counts.set(section.kind, count);
    return { ...section, chapter: count === 1 ? section.kind : section.kind + '-' + count };
  });
  return named.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

// Select complete source sentences. Anchors are optional; new reports fall back to evidence matches.
const anchors = {
  pianote: { product: /练习报告汇总/ },
  'pocket-practice': { all: /服务按重叠/, product: /可试听原曲/, algorithm: /依据录音/, development: /服务按重叠/ },
  amt: { all: /各自选定的阈值/, algorithm: /各自选定的阈值/, development: /流式评估/ },
  'mir-agent': { product: /同一篇内/, development: /本地快照/ },
  musicsearch: { all: /在相同时间/, product: /用户听完/, algorithm: /在相同时间/ },
  rizhi: { all: /语音一次录入|安装程序/, product: /时间冲突|批量创建/, development: /转写在本机|解析表格/ },
  bbhf: { all: /云函数/, product: /共同运动/, development: /云函数/ }
};

function highlight(project, role, sections) {
  const items = sections.filter(s => s.kind !== 'limits').flatMap(s => s.items);
  const table = items.find(item => item.table)?.table;
  if (table && (role === 'all' || role === 'algorithm' || role === 'development')) {
    if (project.id === 'pianote') {
      const row = table.find(([label]) => role === 'development' ? /预览包/.test(label) : /跟谱响应/.test(label));
      if (row?.length === 3) return { title: row[0], text: row[1] + '。' + row[2] + '。' };
    }
    if (project.id === 'mir-agent' && role !== 'development') {
      const row = table.find(([label]) => /口语改写/.test(label));
      if (row?.length === 3 && table[0][1] === '关键词检索' && table[0][2] === '混合检索') {
        const scope = items.some(i => i.text?.includes('排名前三的论文中至少一篇属于预期类别')) ? '以前三篇论文中出现预期类别为准，' : '';
        const caveat = items.some(i => i.text?.includes('前两组题参与过调试')) ? '这组题参与过调试。' : '';
        return { title: row[0], text: scope + '关键词检索命中 ' + row[1] + '，混合检索命中 ' + row[2] + '。' + caveat };
      }
    }
  }
  const candidates = sections.filter(s => s.kind !== 'limits').flatMap(section =>
    section.items.flatMap(item => {
      if (item.table) {
        const [headers, ...rows] = item.table;
        return rows.map(([title, ...values]) => ({
          title, text: values.map((value, i) => headers[i + 1] + ' ' + value).join('，')
        }));
      }
      const sentences = item.text.split(/(?<=[。！？])/).filter(Boolean);
      // Keep the statement of intent next to an example or the design of a future experiment.
      if (sentences.length > 1 && /^(?:设计了|提出了).{1,24}(?:方案|实验)。$/.test(sentences[0])) {
        sentences.splice(0, 2, sentences[0] + sentences[1]);
      }
      return sentences.map(text => ({ title: item.title || section.title, text, kind: section.kind }));
    })
  ).filter(hasEvidence);
  const anchor = anchors[project.id]?.[role];
  const preferred = anchor && candidates.find(c => anchor.test(c.text));
  const score = candidate => relevance(candidate.title + candidate.text, role) + (candidate.kind === role ? 20 : 0);
  return preferred || candidates.sort((a, b) => score(b) - score(a))[0];
}

function projectView(project, role) {
  const sections = readingOrder(project, role);
  const supported = sections.filter(s => s.kind !== 'limits' && s.items.some(hasEvidence));
  const items = supported.flatMap(s => s.items.filter(hasEvidence));
  const text = [project.intro, ...(project.stack || []), ...items.map(itemText)].join('\n');
  const { score, roles } = rankProject(project, role, text, supported);
  if (role !== 'all' && !roles.includes(role)) return null;
  const tags = roles.map(key => evidence(text, key).map(([label]) => label));
  const leading = role === 'all' ? tags.map(group => group[0]) : evidence(text, role).map(([label]) => label);
  return {
    ...project, sections, score, roles,
    tags: [...new Set([...leading, ...tags.flat()].filter(Boolean))],
    highlight: highlight(project, role, sections)
  };
}

function recommendations(projects, role) {
  return projects.map(p => projectView(p, role)).filter(Boolean)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

// Pair-specific distinctions take precedence over automatic matches.
// Only explicitly confirmed integrations may use the dependency type.
const projectRelations = [
  { ids: ['pianote', 'amt'], type: '主题相关',
    reason: '同样面向钢琴演奏分析，Pianote 研究有谱先验的 SIT，低延迟钢琴自动转录研究无谱参照的 AMT。' },
  { ids: ['pianote', 'pocket-practice'], type: '主题相关', technicalRoles: ['algorithm', 'development'],
    reason: '练习同一段难点时，Pianote 让谱面跟随演奏，ScoreTandem 让演奏者跟着分声部伴奏练习。',
    algorithm: '都需要同步音频与谱面。Pianote 实时定位演奏进度，ScoreTandem 根据录音生成跟练谱面。',
    development: '两者都在本机处理音频。可以对照实时采音与上传后分窗处理的实现。' },
  { ids: ['mir-agent', 'musicsearch'], type: '主题相关',
    reason: '同样从模糊描述出发，一个检索论文并定位原文，另一个研究怎样找到目标录音。' },
  { ids: ['rizhi', 'bbhf'], type: '主题相关', technicalRoles: ['development'],
    reason: '对照个人日程与共同运动打卡，看看记录任务时哪些步骤可以简化。',
    development: '同样要保存日常记录，可以对照桌面端的本地文件与小程序的云数据库。' }
];

const sharedMethods = [
  ['谱面对齐', /谱面对齐|MatchMaker|曲谱特征对齐/],
  ['声部分离', /声部分离|分轨|目标声部/],
  ['混合检索', /混合检索|向量排名/],
  ['起音识别', /起音识别|识别音高和起音|MIDI 起音事件/],
  ['离线语音', /离线语音|本地语音模型/],
  ['音频分窗处理', /重叠时间窗|音频分窗/]
];

function relationMethods(project) {
  const items = project.sections.filter(s => s.kind !== 'limits').flatMap(s => s.items.filter(hasEvidence));
  const text = evidenceText([project.intro, ...items.map(itemText)].join('\n'));
  return sharedMethods.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

function relatedProjects(project, role, list, relations = projectRelations) {
  const methods = relationMethods(project);
  const matches = new Map();
  for (const candidate of list) {
    if (candidate.id === project.id || matches.has(candidate.id)) continue;
    if (role !== 'all' && !candidate.roles.includes(role)) continue;
    const pairs = relations.filter(r => r.ids.includes(project.id) && r.ids.includes(candidate.id));
    const pair = pairs.find(r => r.type === '已核实依赖') || pairs[0];
    if (pair) {
      const technical = pair.type === '主题相关' && pair.technicalRoles?.includes(role);
      matches.set(candidate.id, { candidate, type: technical ? '技术相关' : pair.type, reason: pair[role] || pair.reason });
    } else if (role !== 'product' && methods.length) {
      const common = relationMethods(candidate).find(name => methods.includes(name));
      if (common) matches.set(candidate.id, { candidate, type: '技术相关', reason: '两个项目都涉及' + common + '，可以对照各自的处理方法。' });
    }
  }
  // Stable sort keeps the current perspective's ranking for ties.
  const priority = ['已核实依赖', role === 'all' || role === 'product' ? '主题相关' : '技术相关'];
  const weight = item => priority.indexOf(item.type) < 0 ? priority.length : priority.indexOf(item.type);
  return [...matches.values()].sort((a, b) => weight(a) - weight(b)).slice(0, 2);
}

if (typeof module !== 'undefined') module.exports = { recommendations, relatedProjects };
