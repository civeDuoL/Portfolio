// The public router only accepts IDs already visible in the chosen perspective.
function prioritizeProjects(list, value) {
  const available = new Map(list.map(p => [p.id, p]));
  const first = [];
  for (const id of (value || '').split('.')) {
    if (!available.has(id)) continue;
    first.push(available.get(id));
    available.delete(id);
  }
  return { list: [...first, ...available.values()], order: first.map(p => p.id).join('.') };
}

// Each row describes a requirement, and optionally a narrower test for published evidence.
const jobSkills = {
  algorithm: [
    ['模型训练', /模型训练|训练模型|model training/i, /训练两个|训练了|模型训练|训练模型|model training/i],
    ['模型微调', /微调|fine[- ]?tuning/i],
    ['模型评估', /模型评估|算法评测|实验评估|evaluation/i, /配对评估|F1|准确率|召回率|模型评估|评测/],
    ['F1', /\bF1\b/i], ['召回率', /召回率|\brecall\b/i], ['准确率', /准确率|\baccuracy\b/i],
    ['音频转录', /音频转录|钢琴转录|音乐转录|起音识别|\bAMT\b|music transcription/i, /钢琴转录|音频转录|在线钢琴转录|起音识别|转谱/],
    ['实时跟谱', /跟谱|谱面对齐|score following|matchmaker/i, /跟谱|谱面对齐|曲谱特征对齐|MatchMaker/i],
    ['流式处理', /流式|实时音频|低延迟|streaming audio/i, /流式|实时回放|实时音频|跟谱响应|低延迟/],
    ['声部分离', /声部分离|音源分离|分轨|source separation/i, /分轨|声部分离|音源分离|整曲分离/],
    ['信息检索', /信息检索|音乐检索|文献检索|搜索算法|information retrieval|\bMIR\b/i, /检索|向量排名|查找相关论文/],
    ['向量检索', /向量检索|混合检索|语义检索|embedding|vector search/i, /向量检索|混合检索|向量排名|语义检索|embedding/i],
    ['音乐搜索', /哼唱|搜歌|音乐搜索|query by humming/i],
    ['PyTorch', /\bpytorch\b/i], ['ONNX', /\bonnx\b/i], ['GRU', /\bgru\b/i]
  ],
  product: [
    ['产品设计', /产品设计|product design/i, /产品设计|设计.{0,6}方案|界面设计/],
    ['需求分析', /需求分析|用户需求|需求拆解|场景分析/, /需求拆解|用户需求|查找目标|需求分析|围绕.{1,15}需求/],
    ['用户研究', /用户研究|用户调研|用户访谈|user research/i],
    ['交互设计', /交互设计|交互流程|交互原型|交互实现|interaction design|\bUX\b/i, /交互设计|交互实现|点击|双击|切换|追问|确认前|逐项核对/],
    ['流程设计', /流程设计|用户流程|业务流程|用户旅程/, /流程设计|打卡流程|练习流程|逐项核对|预览后续任务/],
    ['可用性测试', /可用性测试|用户测试|usability testing/i],
    ['对照实验', /对照实验|实验设计|A\/B 测试/i, /设计了对照实验|对照实验|配对评估|实验设计/],
    ['数据可视化', /数据可视化|可视化设计|data visualization/i, /数据可视化|瀑布流|音高曲线|横向鼓谱/]
  ],
  development: [
    ['Python', /\bpython(?:3)?\b/i], ['JavaScript', /(?<!\.)\b(?:javascript|js)\b/i],
    ['TypeScript', /\b(?:typescript|ts)\b/i], ['Java', /\bjava\b/i],
    ['C++', /\bc\+\+(?!\+)/i], ['C#', /\bc#/i], ['Unity', /\bunity(?:3d)?\b/i],
    ['Electron', /\belectron\b/i], ['React', /\breact\b/i], ['Vue', /\bvue(?:\.js)?\b/i],
    ['微信小程序', /小程序|mini program/i], ['云函数', /云函数|cloudbase/i],
    ['SQL', /\bsql\b/i, /\b(?:sql|mysql|sqlite|postgresql)\b/i],
    ['MySQL', /\bmysql\b/i], ['SQLite', /\bsqlite\b/i], ['PostgreSQL', /\bpostgresql\b/i],
    ['FFmpeg', /\bffmpeg\b/i], ['音频处理', /音频处理|音频分析|audio processing/i, /采音|音频处理|长音频|转谱|钢琴转录/],
    ['桌面客户端', /桌面应用|桌面开发|桌面客户端|Windows 客户端|desktop app/i, /桌面应用|桌面客户端|Electron|Windows 预览包/i],
    ['本地存储', /本地存储|本地数据|离线存储/, /本地存储|本地快照|写入 JSON|保存在本机|数据目录/],
    ['多进程', /跨进程|多进程|\bIPC\b|进程间通信/i, /跨进程|多进程|\bIPC\b|本机 Python 进程/i],
    ['性能优化', /性能优化|延迟优化|包体优化/, /性能优化|中位延迟从|精简依赖|压缩资源|包体优化/],
    ['单元测试', /单元测试|unit test/i], ['集成测试', /集成测试|integration test/i],
    ['真机调试', /真机调试|真机测试/, /真机(?:上)?调试|真机测试/], ['回归测试', /回归测试|regression test/i]
  ]
};

function jobRequirements(text) {
  const parts = text.normalize('NFKC').split(/[。!?;,\n]/).map(s => s.trim())
    .filter(s => s && !/无需|无须|不要求|不涉及|不需要|不考虑|非必需|not required|no need/i.test(s));
  const skills = [];
  for (const [role, rules] of Object.entries(jobSkills)) {
    for (const [label, pattern, proof = pattern] of rules) {
      if (parts.some(s => pattern.test(s))) skills.push({ label, role, proof });
    }
  }
  const titles = [
    ['algorithm', /算法(?:工程师|研究|岗)|机器学习工程师|研究员|research scientist|ML engineer/i],
    ['product', /产品(?:经理|设计师|岗)|交互设计师|product (?:manager|designer)/i],
    ['development', /(?:软件|前端|后端|客户端|开发)工程师|软件开发|开发岗|software (?:engineer|developer)/i]
  ];
  const title = titles.find(([, pattern]) => pattern.test(parts.slice(0, 2).join(' ')));
  const scores = titles.map(([role]) => ({ role, count: skills.filter(s => s.role === role).length }))
    .sort((a, b) => b.count - a.count);
  return { skills, role: title?.[0] || (scores[0].count > scores[1].count ? scores[0].role : 'all') };
}

// Keep source text for review. Exclude plans, negations and incidental examples.
function jobEvidence(project, stack) {
  const sources = [];
  function add(source, text) {
    for (const sentence of text.split(/(?<=[。！？；])/u)) {
      if (!sentence.trim() || /[?？]|尚无|尚未|还未|未(?:实现|完成|验证|部署|发布|支持|使用|采用|接入)|不(?:支持|涉及|使用|依赖|采用)|暂未|计划(?:实现|使用|加入|开展|训练|用|做|引入|接入|支持|新增|开发|采用)|下一步|拟开发|将(?:在|用|验证|开发|支持|比较|进行|加入|实现)|未来计划|仅供参考/.test(sentence)) continue;
      sources.push({ source, text: sentence });
    }
  }
  for (const section of project.sections) {
    if (section.kind === 'limits' || section.kind === 'credits') continue;
    for (const item of section.items) {
      if (item.table) {
        const [head, ...rows] = item.table;
        for (const row of rows) add(section.title, head.map((h, i) => h + ' ' + row[i]).join(' · '));
      } else add(section.title, item.text);
    }
  }
  add('项目简介', project.intro);
  if (stack?.length) add('技术栈', stack.join(' · '));
  return sources;
}

function matchJob(list, skills, stackFor = p => p.stack) {
  const rows = list.map((project, index) => {
    const sources = jobEvidence(project, stackFor(project));
    const matches = [];
    for (const skill of skills) {
      const evidence = sources.find(s => skill.proof.test(s.text));
      if (evidence) matches.push({ label: skill.label, ...evidence });
    }
    return { project, originalRank: index + 1, matches };
  });
  rows.sort((a, b) => b.matches.length - a.matches.length || a.originalRank - b.originalRank);
  const covered = new Set(rows.flatMap(row => row.matches.map(m => m.label)));
  const missing = skills.filter(skill => !covered.has(skill.label)).map(skill => skill.label);
  const order = rows.filter(row => row.matches.length).map(row => row.project.id).join('.');
  return { rows, order, missing };
}

if (typeof module !== 'undefined') module.exports = { jobRequirements, matchJob, prioritizeProjects };
