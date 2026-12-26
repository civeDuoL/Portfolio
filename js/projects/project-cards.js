// Only promote measurements whose comparison and scope can be recovered together.
function cardMetric(project, role) {
  const { id, highlight } = project;
  if (!highlight || role === 'product') return;
  const items = project.sections.filter(s => s.kind !== 'limits').flatMap(s => s.items);
  const table = items.find(item => item.table)?.table;
  if (!table) return;
  const [headers, ...rows] = table;
  if (id === 'amt' && headers.join('|') === '模型|原录音起音 F1|强混响起音 F1') {
    const base = rows.find(row => row[0] === 'A0 基础模型');
    const augmented = rows.find(row => row[0] === 'A1 混响增强模型');
    const sample = items.map(i => i.text?.match(/MAESTRO 的 (\d+) 首验证曲上进行配对评估/)).find(Boolean);
    if (base && augmented && sample && /各自选定的阈值/.test(highlight.text)
      && [base[1], base[2], augmented[1], augmented[2]].every(v => /^\d+(?:\.\d+)?%$/.test(v))) {
      return {
        title: '强混响起音 F1 · A0 → A1',
        value: base[2] + ' → ' + augmented[2],
        scope: `MAESTRO ${sample[1]} 首验证曲，各自选取阈值。原录音 F1 从 ${base[1]} 变为 ${augmented[1]}。`
      };
    }
  }
  if (id === 'mir-agent' && highlight.title === '口语改写' &&
      headers.join('|') === '题组|关键词检索|混合检索') {
    const row = rows.find(row => row[0] === highlight.title);
    if (row && row.slice(1).every(v => /^\d+\/\d+$/.test(v)) &&
        highlight.text.includes('前三篇论文中出现预期类别') && highlight.text.includes('参与过调试')) {
      return {
        title: '口语改写 · 前三篇类别命中',
        value: row[1] + ' → ' + row[2],
        scope: '从关键词检索切换到混合检索。这组题参与过调试。'
      };
    }
  }
  if (id === 'pianote' && headers.join('|') === '改进项|验证结果|测量范围') {
    const row = rows.find(row => row[0] === highlight.title);
    if (!row?.[2]) return;
    const latency = row[1].match(/^中位延迟从(约?\s*[\d.–-]+) 毫秒降至(约?\s*[\d.]+) 毫秒$/);
    if (latency && row[0] === '跟谱响应') {
      return { title: '跟谱中位延迟', value: latency[1] + ' → ' + latency[2] + ' 毫秒', scope: row[2] };
    }
    const size = row[1].match(/^从\s*([\d,.]+ MiB)\s*缩至\s*([\d,.]+ MiB)，(减少 [\d.]+%)$/);
    if (size && row[0] === 'Windows 预览包') {
      return { title: row[0], value: size[3], scope: size[1] + ' → ' + size[2] + '。' + row[2] };
    }
  }
}

// Prefer a complete sentence that explains what the project does.
const summaryCues = new Map([
  ['amt', /这个项目尝试/], ['mir-agent', /MIR-Agent 把/],
  ['pianote', /Pianote 通过/], ['musicsearch', /MusicSearch 研究/],
  ['pocket-practice', /ScoreTandem 在/]
]);

function cardContent(project, role) {
  const sentences = project.intro.match(/[^。！？]+[。！？]?”?/gu) || [];
  const cue = summaryCues.get(project.id);
  const summary = (cue && sentences.find(s => cue.test(s))) || sentences[0] || project.subtitle;
  const metric = cardMetric(project, role);
  const item = project.highlight;
  let result;
  if (!metric && item && item.text !== summary) {
    const plan = /调研|方案设计|实验设计/.test(project.status);
    result = {
      title: plan ? '研究方案' : item.title || '项目进展',
      text: item.text
    };
  }
  // Use a short, self-contained role highlight when one is available.
  const excerpt = role !== 'all' && result && result.text.length <= 60 ? result.text : summary;
  const description = excerpt.startsWith(project.name + ' ') ? excerpt.slice(project.name.length + 1) : excerpt;
  return { summary, short: project.subtitle || summary, description, metric, result };
}

if (typeof module !== 'undefined') module.exports = { cardContent };
