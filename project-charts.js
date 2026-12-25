// Derive labels, values and scale from the same table shown in the report.
function reportChart(table) {
  const [headers, ...rows] = table;
  if (!rows.length || rows.some(row => row.length !== 3 || row.some(cell => !cell))) return;
  const key = headers.join('|');
  if (key === '模型|原录音起音 F1|强混响起音 F1') {
    if (rows.length !== 2 || rows.some(row => row.slice(1).some(value =>
      !/^\d+(?:\.\d+)?%$/.test(value) || parseFloat(value) > 100))) return;
    return {
      title: '起音 F1', scale: '统一刻度 0–100%',
      groups: [1, 2].map(i => {
        const change = Math.round((parseFloat(rows[1][i]) - parseFloat(rows[0][i])) * 100) / 100;
        return {
          label: headers[i], change: change === 0 ? '持平' : (change > 0 ? '+' : '') + change + ' 个百分点',
          bars: rows.map(row => ({ label: row[0], text: row[i], width: parseFloat(row[i]) }))
        };
      })
    };
  }
  if (key === '题组|关键词检索|混合检索') {
    const groups = [];
    for (const row of rows) {
      const counts = row.slice(1).map(value => value.match(/^(\d+)\/(\d+)$/));
      if (counts.some(m => !m || !Number(m[2]) || Number(m[1]) > Number(m[2]) ||
        !Number.isSafeInteger(Number(m[2]))) || counts[0][2] !== counts[1][2]) return;
      const delta = Number(counts[1][1]) - Number(counts[0][1]);
      groups.push({
        label: row[0], change: delta ? (delta > 0 ? '多命中 ' : '少命中 ') + Math.abs(delta) + ' 题' : '命中数相同',
        bars: counts.map((m, index) => ({ label: headers[index + 1], text: m[0], width: 100 * m[1] / m[2] }))
      });
    }
    return { title: '各题组检索命中', scale: '命中题数 / 总题数 · 条长按比例显示', groups };
  }
  if (key !== '改进项|验证结果|测量范围') return;
  const groups = [];
  for (const [label, result, scope] of rows) {
    // Keep the reported interval visible, using its upper endpoint for the bar.
    const match = result.match(/^(.*?)从\s*(约?\s*([\d,.]+)(?:[–-]([\d,.]+))?)\s*(毫秒|次|MiB)\s*(?:降至|缩至)\s*(约?\s*([\d,.]+))\s*\5(，减少 [\d.]+%)?$/);
    if (!match) return;
    const [, subject, before, low, high, unit, after, end, reduction] = match;
    const values = [low, high || low, end].map(v =>
      /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(v) ? Number(v.replaceAll(',', '')) : NaN);
    const [start, max, finish] = values;
    if (!values.every(Number.isFinite) || !max || start > max || finish > start) return;
    groups.push({
      label: label + (subject ? ' · ' + subject : ''), scope, change: reduction?.slice(1),
      bars: [
        { label: '优化前', text: before + ' ' + unit, width: 100, solid: start / max * 100 },
        { label: '优化后', text: after + ' ' + unit, width: finish / max * 100 }
      ]
    });
  }
  return { title: '工程优化对照', scale: '各项独立刻度 · 斜线表示测量区间', groups };
}

function renderComparison(chart, tableHTML) {
  const groups = chart.groups.map(group => `
    <div class="comparison-group">
      <div class="comparison-title"><strong>${escapeHTML(group.label)}</strong>
        ${group.change ? '<span>' + escapeHTML(group.change) + '</span>' : ''}</div>
      ${group.bars.map(bar => `<div class="comparison-row">
        <span>${escapeHTML(bar.label)}</span>
        <div class="comparison-track" aria-hidden="true"><i style="width:${bar.width}%;--solid:${bar.solid ?? 100}%"></i></div>
        <b>${escapeHTML(bar.text)}</b></div>`).join('')}
      ${group.scope ? '<p>' + escapeHTML(group.scope) + '</p>' : ''}
    </div>`).join('');
  return `<div class="comparison" data-comparison>
    <div class="comparison-header"><h3>${escapeHTML(chart.title)}</h3>
      <div class="view-switch" role="group" aria-label="结果显示方式">
        <button type="button" aria-pressed="true">对比图</button>
        <button type="button" aria-pressed="false">数据表</button>
      </div>
    </div>
    <div class="comparison-plot"><p>${escapeHTML(chart.scale)}</p>${groups}</div>
    <div hidden>${tableHTML}</div>
  </div>`;
}

function initComparison(root) {
  const buttons = root.querySelectorAll('button');
  const plot = root.querySelector('.comparison-plot');
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    plot.hidden = i !== 0;
    plot.nextElementSibling.hidden = i === 0;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  }));
}

if (typeof module !== 'undefined') module.exports = { reportChart };
