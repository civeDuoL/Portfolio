// Reviewed project work only. Each short label needs an anchor in the public report.
// The last column promotes the relevant work when the reader changes perspective.
const confirmedWork = new Map([
  ['amt', {
    work: [
      ['训练两组 GRU 模型', /训练两个短窗单向 GRU 模型/],
      ['设计混响对照', /A1 在训练时加入模拟混响/],
      ['配对评估起音识别', /验证曲上进行配对评估/]
    ],
    resources: [
      ['RTT 预训练模型', /预训练的 RTT/],
      ['MAESTRO 验证曲', /MAESTRO 的.*验证曲/]
    ]
  }],
  ['pianote', {
    work: [
      ['分段练习与单手提示', /分段循环和单手提示/, 'product'],
      ['接入实时跟谱', /用 MatchMaker 将演奏与.*对齐/, 'algorithm'],
      ['练习报告与重练推荐', /练习报告汇总.*重练/, 'product'],
      ['采音与分析进程对接', /麦克风采音.*本机 Python 进程/, 'development'],
      ['跟谱延迟优化', /跟谱响应.*中位延迟.*降至/, 'algorithm'],
      ['预览包精简', /精简依赖、压缩资源/, 'development']
    ],
    resources: [
      ['Unity 引擎', /Unity 负责/],
      ['MatchMaker 跟谱库', /用 MatchMaker/],
      ['在线钢琴转录模型', /在线钢琴转录模型/]
    ]
  }],
  ['pocket-practice', {
    work: [
      ['长音频分窗与合并', /按重叠时间窗处理长音频并合并结果/, 'algorithm'],
      ['候选声部校验', /校验.*候选轨/, 'algorithm'],
      ['分声部试听与跟练', /可试听原曲、伴奏和目标声部/, 'product'],
      ['吉他分轨核对提示', /界面标为待核对/, 'product'],
      ['按声部重新处理', /只重做当前声部/, 'development'],
      ['伴奏与谱面导出', /下载相应 WAV 伴奏/, 'development']
    ],
    resources: [['Python', /Python 3/], ['FFmpeg', /FFmpeg/], ['ONNX', /ONNX/], ['SQLite', /SQLite/]]
  }],
  ['mir-agent', {
    work: [
      ['关键词与向量排名融合', /关键词排名与多语言 E5 向量排名按论文合并/, 'algorithm'],
      ['文献去重与索引', /按文件指纹去重/, 'development'],
      ['原文段落定位', /再查一次相关段落/],
      ['检索命中评测', /项目评测以排名前三/, 'algorithm'],
      ['离线检索与回退', /索引失效时自动模式回退/, 'development']
    ],
    resources: [
      ['多语言 E5 向量模型', /多语言 E5 向量/],
      ['MySQL', /同步到 MySQL/],
      ['可选在线模型', /可选的在线模型/]
    ]
  }],
  ['musicsearch', {
    work: [
      ['检索需求调研', /明确了两种查找目标/, 'product'],
      ['错误线索处理方案', /提出了处理错误线索的方案/, 'product'],
      ['对照实验设计', /设计了对照实验/, 'algorithm'],
      ['评估指标选取', /记录前三名命中率/, 'algorithm']
    ],
    resourceLabel: '参考资料',
    resources: [['相关论文', /相关论文/], ['产品资料', /产品资料/], ['公开专利', /公开专利/]]
  }],
  ['rizhi', {
    work: [
      ['计划与记录交互设计', /每日任务|计划临时有变/, 'product'],
      ['本地存储与归档', /按月.*JSON/, 'development'],
      ['Windows 打包发布', /输出 Windows x64 安装程序|Windows v\d/],
      ['提醒设置', /分别设置课程提醒/, 'product'],
      ['多格式导入', /解析表格、PDF 和图片/, 'development']
    ],
    resources: [
      ['Electron 桌面框架', /Electron/],
      ['SheetJS', /SheetJS/],
      ['Tesseract.js', /Tesseract\.js/],
      ['本地语音模型', /本地语音模型/]
    ]
  }],
  ['bbhf', {
    work: [
      ['打卡流程与界面设计', /完成界面设计与交互实现/, 'product'],
      ['页面组件与真机调试', /开发页面组件.*真机/, 'development'],
      ['云函数与数据库对接', /云函数连接小程序与云数据库/, 'development']
    ],
    resources: [['微信开发者工具', /微信开发者工具/], ['CloudBase 云服务', /CloudBase/]]
  }]
]);

function projectCredits(project, role) {
  if (project.credits) {
    return project.credits.map(({ label, text }) => ({ label, entries: [{ text }] }));
  }
  const guide = confirmedWork.get(project.id);
  if (!guide) return [];
  const evidence = project.sections.filter(s => s.kind !== 'limits').flatMap(section =>
    section.items.map((item, index) => ({
      chapter: section.chapter, index,
      source: item.table ? item.table.flat().join(' ') : item.title + ' ' + item.text
    }))
  );
  const rows = [];
  const shared = /团队|协作|共同(?:开发|负责|设计|完成)|合作(?:开发|完成)|分工|非独立|(?:他人|同事|同学|队友)负责/;
  if (![project.intro, ...evidence.map(item => item.source)].some(text => shared.test(text))) {
    const ordered = [...guide.work].sort((a, b) => Number(b[2] === role) - Number(a[2] === role));
    const entries = ordered.flatMap(([text, pattern]) => {
      const match = evidence.find(item => pattern.test(item.source) &&
        !/尚未|还未|暂未|未实现|未完成|计划(?:将|训练|用|在|开发|实现|开展)|下一步|拟开发|将(?:实现|训练|开发|验证)/.test(item.source));
      return match ? [{ text, chapter: match.chapter, index: match.index }] : [];
    }).slice(0, 3);
    if (entries.length) rows.push({ label: '独立完成', entries });
  }
  const stack = (project.stack || []).join(' ');
  const resources = guide.resources.filter(([, pattern]) => pattern.test(stack) || evidence.some(item => pattern.test(item.source)))
    .map(([text]) => ({ text }));
  if (resources.length) rows.push({ label: guide.resourceLabel || '技术基础', entries: resources });
  return rows;
}

if (typeof module !== 'undefined') module.exports = { projectCredits };
