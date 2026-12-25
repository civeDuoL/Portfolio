// Editorial questions and reading cues only. Facts and figures stay in the report.
const caseGuides = new Map([
  ['pianote', {
    questions: {
      algorithm: '琴声快慢不一，怎样判断演奏者弹到了哪一小节？',
      product: '练习结束后，怎样帮演奏者找到最值得重练的小节？',
      development: '从麦克风采音到画面跟随，哪些工作在本机完成？'
    },
    chapters: {
      progress: '从选曲到分段重练',
      results: '跟谱响应、环境干扰与预览包',
      limits: '哪些场景仍需验证？',
      product: { progress: '什么时候自由练习，什么时候跟原速演奏？', results: '哪些体验已有工程测试支持？' },
      algorithm: { progress: '跟谱与音符转录分别解决什么问题？', results: '响应速度与误触发如何测量？' },
      development: { progress: '采音、分析与画面更新如何衔接？', results: '本机性能与打包优化' }
    },
    // Keep the conditions of each claim together. Only split recognized sentences.
    notes: [
      ['product', /^自由练习/, /^Unity 负责[^。]+。/, '跟谱实现'],
      ['product', /^原曲演奏/, /^按原速推进[^。]+。/, '识别方式'],
      ['algorithm', /^自由练习/, /支持从指定小节[^。]+。单手提示[^。]+。$/, '使用限制'],
      ['development', /^原曲演奏/, /练习报告汇总[^。]+。$/, '输出']
    ],
    order: {
      algorithm: ['自由练习', '原曲演奏', '练习流程'],
      development: ['自由练习', '练习流程', '原曲演奏']
    },
    cues: [
      [/^练习流程/, '练习准备', '输入校准', '选曲与准备', '设备校准'],
      [/^自由练习/, '自由练习', '谱面对齐', '按自己的速度练', '客户端与分析进程'],
      [/^原曲演奏/, '原曲演奏', '音符检测', '从报告返回练习', '生成练习报告']
    ]
  }],
  ['pocket-practice', {
    questions: {
      algorithm: '从整曲中分离声部后，怎样判断哪些音轨可以转谱？',
      product: '怎样从听清一个声部，过渡到自己跟着伴奏演奏？',
      development: '怎样处理长音频，并让用户只重做需要的声部？'
    },
    chapters: {
      progress: '从一首歌到一段可循环的练习',
      results: '实测范围与草谱限制',
      algorithm: { progress: '分窗处理、候选轨校验与分轨转谱', results: '短片段上验证了什么？' },
      product: { progress: '从离线试练到导入自己的歌曲', results: '练习谱有哪些使用限制？' },
      development: { progress: '从整曲上传到按声部重新处理', results: '本机测试与导出验证' }
    },
    notes: [
      ['product', /^从短片段/, /服务按重叠[^。]+。$/, '音频处理'],
      ['algorithm', /^从短片段/, /^配置本机推理[^。]+。/, '输入条件'],
      ['development', /^从短片段/, /^配置本机推理[^。]+。/, '上传限制'],
      ['development', /^精细分轨/, /对已有上传[^。]+。$/, '重新处理']
    ],
    order: {
      product: ['Windows 本机演示', '从短片段扩展到整首歌', '加入吉他和钢琴的上传练习', '精细分轨可练不同吉他声部'],
      algorithm: ['从短片段扩展到整首歌', '精细分轨可练不同吉他声部', '加入吉他和钢琴的上传练习', 'Windows 本机演示'],
      development: ['从短片段扩展到整首歌', '精细分轨可练不同吉他声部', '加入吉他和钢琴的上传练习', 'Windows 本机演示']
    },
    cues: [
      [/^从短片段/, '导入歌曲', '分窗与校验', '导入歌曲', '长音频处理'],
      [/^精细分轨/, '多吉他分轨', '分轨不确定性', '核对与重试', '按声部重做'],
      [/^加入吉他/, '练习与导出', '转写输出', '切换试听与看谱', '可视化与导出'],
      [/^Windows 本机演示/, '离线体验', '演示条件', '先用示例曲试练', '本机启动']
    ]
  }],
  ['amt', {
    questions: { algorithm: '在训练中加入混响，能否减少余响对下一次击键识别的干扰？' },
    chapters: { progress: '如何比较两种训练方法？', results: '强混响与原录音上的起音识别', limits: '起音准确性与响应时间的区别' },
    cues: [
      [/预训练的 RTT/, '流式评估准备'],
      [/短窗单向 GRU/, '训练条件对照'],
      [/配对评估/, '样本与匹配规则']
    ]
  }],
  ['mir-agent', {
    questions: {
      algorithm: '换成口语表达，混合检索还能找到相关论文吗？',
      development: '从本地 PDF 到可核对的引用，怎样保留原文出处？'
    },
    chapters: {
      progress: '从文献入库到原文核对', results: '关键词检索与混合检索对照',
      algorithm: { progress: '怎样合并关键词与向量排名？', results: '不同问法下的类别命中' },
      development: { progress: '离线索引、检索回退与证据定位', results: '开发库验证与单元测试' }
    },
    notes: [
      ['algorithm', /^支持口语提问/, /建好索引后[^。]+。$/, '索引条件'],
      ['development', /^支持口语提问/, /^[^。]+按论文合并。/, '排序方法']
    ],
    cues: [
      [/^整理文献/, '文献入库', '语料准备', '', '去重与存储'],
      [/^支持口语提问/, '跨语言检索', '排名融合', '', '索引与回退'],
      [/^追查证据/, '结果核对', '段落检索', '', '引用定位']
    ]
  }],
  ['musicsearch', {
    questions: {
      algorithm: '旋律和歌词互相矛盾时，怎样比较不同的追问策略？',
      product: '歌名对了、演唱者不对，下一步应该怎么问？'
    },
    chapters: {
      progress: '找歌场景与待验证的方案',
      limits: '开展验证前还缺什么？',
      algorithm: { progress: '研究问题、检索策略与对照实验设计' },
      product: { progress: '从错记线索到版本确认' }
    },
    cues: [
      [/梳理了/, '目标差异', '检索目标', '用户想找回什么'],
      [/提出了/, '方案构想', '错误线索处理', '追问与纠错'],
      [/设计了对照实验/, '实验设计', '对照条件与评价指标', '如何验证方案']
    ]
  }],
  ['rizhi', {
    questions: {
      product: '临时改期时，怎样看清当天还有哪些安排会受影响？',
      development: '怎样在本机处理语音、保存记录并按日期恢复数据？'
    },
    chapters: {
      all: { product: '调整计划与回顾时间分配', development: '桌面客户端与本地数据' },
      product: { product: '从安排今天到回顾今天', development: '这些操作背后的技术实现' },
      development: { development: '从桌面客户端到本地存储', product: '数据能力支持哪些日常操作？' }
    },
    order: {
      all: ['每日任务', '节奏提醒', '生活记录', '数据控制'],
      product: ['每日任务', '节奏提醒', '生活记录', '数据控制']
    }
  }],
  ['bbhf', {
    questions: {
      product: '如何把共同运动的需求落到打卡页面上？',
      development: '怎样把小程序页面、云函数和数据库连接起来？'
    },
    chapters: {
      product: '共同运动的打卡场景',
      development: '从真机调试到提审准备'
    }
  }]
]);

// Roles share the same source items. The short cues above are in the order below.
const cueIndex = { all: 1, algorithm: 2, product: 3, development: 4 };
const phaseLabels = {
  all: '项目方案', algorithm: '研究方法', product: '使用流程', development: '工程实现'
};

function reportEntry(item, section, guide, role) {
  if (item.table) return item;
  const body = item.text;
  const note = (label, tone) => ({ ...item, label, tone });
  if (section.kind === 'limits') {
    if (item.title) return item;
    const groups = { boundary: [], neutral: [], plan: [] };
    for (const text of body.split(/(?<=[。！？])/u).filter(Boolean)) {
      if (/下一步|计划|将在|将验证|后续/.test(text)) groups.plan.push(text);
      else if (/仍可能|不能证明|尚未|未能|尚无|仍待/.test(text)) groups.boundary.push(text);
      else groups.neutral.push(text);
    }
    const blocks = [
      { text: groups.boundary.join(''), label: '当前限制', tone: 'boundary' },
      { text: groups.neutral.join('') },
      { text: groups.plan.join(''), label: '后续计划', tone: 'plan' }
    ].filter(block => block.text);
    return { ...item, blocks };
  }
  if (/尚无可展示的原型|尚无实测结果/.test(body)) return note(item.title || '当前阶段', 'boundary');
  if (section.kind === 'results') {
    if (item.title) return item;
    if (/开发库收录|评测以/.test(body)) return note('评测口径');
    if (/误报也有所增加|参与过调试/.test(body)) return note('结果解读与限制', 'boundary');
    if (/漏检或串音|短片段 CPU 实测/.test(body)) return note('适用范围', 'boundary');
    if (/单元测试/.test(body)) return note('工程测试');
  }
  const cue = guide?.cues?.find(([pattern]) => pattern.test(item.title || body));
  const label = cue?.[cueIndex[role]] || cue?.[1] || item.title;
  const split = guide?.notes?.find(([direction, title, sentence]) =>
    direction === role && title.test(item.title) && sentence.test(body));
  if (split) {
    const [, , sentence, caption] = split;
    const main = body.replace(sentence, '');
    if (main.trim()) return { ...item, label, main, aside: { caption, text: body.match(sentence)[0] } };
  }
  return note(label);
}

function buildStory(project, role) {
  const guide = caseGuides.get(project.id);
  const sections = project.sections.map(section => {
    const { chapter, kind } = section;
    // A later report can replace the original walkthrough with a dated changelog.
    const releases = kind === 'progress' && section.items.some(item => /^\d{4}-\d{2}-\d{2}/.test(item.title));
    const custom = !releases && (guide?.chapters?.[role]?.[chapter] || guide?.chapters?.[chapter]);
    const heading = typeof custom === 'string' ? custom : section.title;
    const proposed = /调研|方案设计|实验设计/.test(project.status);
    const phase = proposed ? '方案设计' : phaseLabels[role];
    let label = kind === 'progress' && typeof custom === 'string' ? phase : section.title;
    if (kind === 'limits' && section.title === '下一步与展示边界') label = '限制与计划';
    const items = section.items.map(item => reportEntry(item, section, guide, role));
    const sequence = guide?.order?.[role];
    if (sequence && items.every(item => item.title && sequence.includes(item.title))) {
      items.sort((a, b) => sequence.indexOf(a.title) - sequence.indexOf(b.title));
    }
    return { ...section, label, heading, items };
  });
  return { question: guide?.questions?.[role], sections };
}

if (typeof module !== 'undefined') module.exports = { buildStory };
