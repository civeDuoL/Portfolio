import { isDeepStrictEqual } from 'node:util';
import charts from '../js/projects/project-charts.js';
import credits from '../js/projects/project-credits.js';

// Inspect only material destined for the public site. Never echo matched values.
const privatePatterns = [
  /(?:^|[^a-z])[a-z]:[\\/]|\\\\[^\\]+\\|file:\/\/|\/(?:home|Users|private|mnt|tmp|var|etc)\/|~\/|(?:^|[\\/])\.(?:env|git|ssh)\b|\.md\b/i,
  /(?:密钥|密码|口令|令牌|token|api[_ -]?key|secret|password|authorization)["']?\s*[:=：]|Bearer\s+\S{8,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
  /\b(?:gh[pousr]_|github_pat_|sk-)[a-z0-9_-]{12,}|[a-f0-9]{40,}|https?:\/\/[^/\s]+:[^/\s]+@/i,
  /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?<!\d)1[3-9]\d(?:[ -]?\d){8}(?!\d)|(?:微信号|身份证号|手机号|联系方式)\s*[:：]/i,
  /内部核对资料|仅供内部|禁止公开|不得公开|请勿公开|不对外公开/
];

export function sensitive(value) {
  if (value && typeof value === 'object') return Object.values(value).some(sensitive);
  return typeof value === 'string' && privatePatterns.some(pattern => pattern.test(value));
}

export function validDay(day) {
  return /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day))
    && new Date(day).toISOString().slice(0, 10) === day;
}

const delivered = /已上线|已发布|正式发布/;
const pending = /尚未|暂未|未实现|未完成|未发布|未上线|下一步|计划(?:在|将|用|新增|实现|支持|开发|训练|开展|验证|加入|进行)|拟开发|有待验证|预计达到/;
const planOnly = text => /^(?:计划(?:在|将|用|新增|实现|支持|开发|训练|开展|验证|加入|进行)|预计|拟开发|尚未|暂未|未实现|未完成|未发布|未上线|下一步|有待验证)/.test(text)
  && !/已完成|已通过|实测|已验证|已发布|已上线/.test(text);
const owner = p => credits.projectCredits(p, 'all').filter(r => /^(独立完成|个人贡献)$/.test(r.label));
const tables = p => p.sections.flatMap(s => s.items.map(i => i.table).filter(Boolean));

function checkTable(table, text, error, warn) {
  const [headers, ...rows] = table;
  if (!headers?.length || !rows.length || table.some(row => row.length !== headers.length || row.some(v => !v.trim()))) {
    error('table.shape', '表格存在空单元格或行列缺失');
    return;
  }
  const key = headers.join('|');
  const scope = headers.findIndex(h => /测量范围|测试条件|实验条件/.test(h));
  const seen = new Map();
  for (const row of rows) {
    const label = [row[0], scope < 0 ? '' : row[scope]].join('|');
    if (seen.has(label) && !isDeepStrictEqual(seen.get(label), row)) {
      warn('fact.duplicate', '同名指标对应不同数值，请区分实验条件或版本');
    }
    seen.set(label, row);
    row.forEach((value, i) => {
      if (/准确率|召回率|F1|命中率|通过率|精确率/i.test(headers[i]) && /^-?[\d.]+%$/.test(value)
          && !(parseFloat(value) >= 0 && parseFloat(value) <= 100)) {
        error('metric.range', '比率超出 0–100%');
      }
      const count = value.match(/^(\d+)\/(\d+)$/);
      if (count && /命中|题组|通过|正确/.test(key) && (!Number(count[2]) || Number(count[1]) > Number(count[2]))) {
        error('metric.count', '命中或通过数量超出总数，或分母为零');
      }
    });
  }
  if (key === '模型|原录音起音 F1|强混响起音 F1') {
    if (!/验证曲|测试集|验证集|数据集/.test(text) || !/阈值/.test(text) || !/\d+\s*毫秒/.test(text)) {
      error('metric.conditions', '钢琴转录对照缺少数据范围、阈值说明或起音容差');
    }
    const base = rows.find(row => /^A0\b/.test(row[0]));
    const next = rows.find(row => /^A1\b/.test(row[0]));
    const claim = text.match(/强混响条件下的起音 F1 (?:提高|提升)了?\s*([\d.]+)\s*个百分点，原录音上下降了?\s*([\d.]+)\s*个百分点/);
    if (base && next && claim && [1, 2].some(i => {
      const change = parseFloat(next[i]) - parseFloat(base[i]);
      return Math.abs(change - (i === 1 ? -Number(claim[2]) : Number(claim[1]))) > .005;
    })) error('fact.delta', '正文起音 F1 变化与 A0、A1 表格不一致');
  }
  if (key === '题组|关键词检索|混合检索') {
    if (!/前三篇|排名前三|Top\s*3/i.test(text)) error('metric.conditions', '检索对照缺少前三篇命中口径');
    for (const [, a, b] of rows) {
      const denominator = value => value.match(/^\d+\/(\d+)$/)?.[1];
      if (denominator(a) && denominator(b) && Number(denominator(a)) !== Number(denominator(b))) {
        error('metric.denominator', '同一题组的两种检索方式使用了不同的总题数');
      }
    }
  }
  if (key === '改进项|验证结果|测量范围') {
    for (const [, result] of rows) {
      const m = result.match(/从\s*([\d,.]+)\s*MiB\s*缩至\s*([\d,.]+)\s*MiB，减少\s*([\d.]+)%/);
      if (!m) continue;
      const [before, after, reduction] = m.slice(1).map(v => Number(v.replaceAll(',', '')));
      if (!before || Math.abs((before - after) * 100 / before - reduction) > .05) {
        error('fact.size', '包体缩减比例与前后大小不一致');
      }
    }
  }
  if (['模型|原录音起音 F1|强混响起音 F1', '题组|关键词检索|混合检索', '改进项|验证结果|测量范围'].includes(key)) {
    if (!charts.reportChart(table)) warn('metric.comparison', '对照表将按原表展示，请复核单位、区间和数值');
  } else if (scope < 0 && /F1|准确率|召回率|延迟|命中率/.test(key) && !/样本|测试集|验证集|测试环境|测量范围/.test(text)) {
    warn('metric.scope', '请补充实验范围、样本或测量条件');
  }
}

export function auditProjects(projects, previous, today) {
  const issues = [];
  const names = new Set(), ids = new Set();
  for (const p of projects) {
    const id = sensitive(p.id) ? '未公开项目' : p.id;
    const add = (level, code, message) => {
      if (!issues.some(i => i.id === id && i.code === code)) issues.push({ level, id, code, message });
    };
    const error = (code, message) => add('阻止', code, message);
    const warn = (code, message) => add('复核', code, message);
    if (sensitive(p)) error('privacy', '公开区可能含本机路径、凭据、联系方式或内部标记');
    const name = p.name.trim().normalize('NFKC').toLowerCase();
    if (!/^[a-z0-9\u3400-\u9fff-]+$/.test(p.id) || ids.has(p.id) || names.has(name)) {
      error('identity', '项目标识无效、重复或同名项目对应多个地址');
    }
    ids.add(p.id);
    names.add(name);
    const old = previous.find(item => item.id === p.id);
    if (!p.date && !p.reportDate) warn('date.unknown', '缺少内容日期，无法判断时效');
    for (const day of [p.date, p.reportDate].filter(Boolean)) {
      if (!validDay(day) || day > today) error('date.invalid', '日期无效或晚于本机日期');
    }
    if (p.date && p.reportDate && p.date > p.reportDate) error('date.order', '内容日期晚于报告日期');
    if (validDay(p.date || p.reportDate) && (Date.parse(today) - Date.parse(p.date || p.reportDate)) / 86400000 > 60) {
      warn('date.stale', '内容已超过 60 天，复核当前阶段与可用素材');
    }
    const facts = p.sections.filter(s => s.kind !== 'limits').flatMap(s => s.items);
    const text = [p.intro, ...facts.map(i => i.text)].join('\n');
    if (delivered.test(p.status) && /尚未发布|未发布|尚未上线/.test(p.intro)) {
      warn('fact.release', '阶段与简介中的发布状态可能冲突，请核对版本范围');
    }
    if (old && (old.name !== p.name || (delivered.test(old.status) && !delivered.test(p.status)))) {
      warn('fact.change', '项目名称变化或已发布标记消失，请核对项目身份与阶段');
    }
    for (const section of p.sections.filter(s => s.kind === 'results')) {
      const entries = section.items.map(i => i.table ? i.table.flat().join(' ') : i.text);
      if (entries.length && entries.every(planOnly)) {
        error('result.plan', '验证结果只有计划或未完成说明，请移到下一步或补足验证依据');
      } else if (entries.some(s => pending.test(s))) {
        warn('result.boundary', '结果中包含计划或待验证说明，核对是否已区分实测与限制');
      }
    }
    const personal = owner(p);
    if (!personal.length) warn('credit.missing', '没有可定位的个人分工，勿自动推断独立完成');
    if (p.credits?.some(c => c.label === '独立完成') && /团队共同完成|多人合作完成|并非独立完成/.test(text)) {
      warn('credit.team', '存在协作描述，请核对独立工作的边界');
    }
    for (const c of p.credits || []) {
      if (!/^(独立完成|个人贡献)$/.test(c.label)) continue;
      if (planOnly(c.text)) error('credit.pending', '个人成果标注为未完成计划');
      else if (pending.test(c.text)) warn('credit.boundary', '个人分工含有计划或限制说明，请核对已完成范围');
      if (p.credits.some(other => /协作分工|第三方技术|参考资料/.test(other.label) && other.text === c.text)) {
        error('credit.conflict', '同一工作被同时标注为个人贡献与协作或外部来源');
      }
    }
    if (old && !isDeepStrictEqual(old.credits, p.credits)) warn('credit.changed', '报告中的分工声明发生变化，请核对授权和来源');
    const current = tables(p);
    for (const table of current) checkTable(table, text, error, warn);
    if (old && tables(old).some(t => !current.some(c => isDeepStrictEqual(t[0], c[0])))) {
      warn('metric.changed', '既有表格缺失或表头变化，复核图表、实验条件和指标口径');
    }
  }
  return issues;
}
