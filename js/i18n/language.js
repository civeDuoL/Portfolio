// Only localize the rendered public view. Ranking, evidence and links use the original report.
let english = false;
let dictionary;
function loadEnglish() {
  return dictionary ??= new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'js/i18n/english.js';
    script.onload = () => resolve(true);
    script.onerror = () => { dictionary = null; resolve(false); };
    document.head.append(script);
  });
}

function translate(value) {
  if (!english || !/[\u3400-\u9fff]/.test(value)) return value;
  const key = value.trim();
  const words = window.portfolioEnglish;
  if (Object.hasOwn(words, key)) return value.replace(key, () => words[key]);
  const count = key.match(/^(\d+) 个项目 · (.*)$/);
  if (count) return count[1] + ' projects · ' + translate(count[2]);
  const prefix = key.match(/^· (\d+ \/ )(.*)$/);
  if (prefix) return '· ' + prefix[1] + translate(prefix[2]);
  const back = key.match(/^返回(.+)项目概览$/);
  if (back) return 'Back to ' + translate(back[1]) + ' overview';
  const copy = key.match(/^复制「(.+)」章节链接$/);
  if (copy) return 'Copy link to ' + translate(copy[1]);
  if (/ [↗↑→]$/.test(key)) return translate(key.slice(0, -2)) + key.slice(-2);
  if (key.includes(' · ')) {
    // Captions and version labels can themselves contain the separator.
    const parts = key.split(' · ');
    const result = [];
    while (parts.length) {
      let length = parts.length;
      while (length > 1 && !Object.hasOwn(words, parts.slice(0, length).join(' · '))) length--;
      result.push(translate(parts.splice(0, length).join(' · ')));
    }
    return result.join(' · ');
  }
  return value.replace(/^(\s*)手机号：/, '$1Phone · ').replace(/^(\s*)邮箱：/, '$1Email · ')
    .replace(/^(\s*)微信号：/, '$1WeChat · ').replace(/^跳至第 (\d+) 小节$/, 'Go to bar $1')
    .replace(/^循环第 (\d+) 小节$/, 'Loop bar $1').replace(/^(当前为)?第 (\d+) 张图片$/, 'Image $2');
}

const originals = new WeakMap();
function localize(page, failed) {
  const lang = document.getElementById('language');
  lang.textContent = english ? '中' : 'EN';
  lang.lang = english ? 'zh-CN' : 'en';
  lang.setAttribute('aria-label', english ? '切换至中文' : 'Switch to English');
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  let missing = false;
  function update(node) {
    const remembered = originals.get(node);
    if (remembered && node.nodeValue === remembered.translation) node.nodeValue = remembered.source;
    if (!english || !/[\u3400-\u9fff]/.test(node.nodeValue)) return;
    const source = node.nodeValue;
    const translation = translate(source);
    if (/[\u3400-\u9fff]/.test(translation)) missing = true;
    originals.set(node, { source, translation });
    node.nodeValue = translation;
  }
  for (const root of [document.querySelector('.site-header'), page, document.getElementById('manual-copy')]) {
    for (const element of [root, ...root.querySelectorAll('*')]) {
      if (element === lang) continue;
      for (const node of element.childNodes) if (node.nodeType === Node.TEXT_NODE) update(node);
      for (const attr of ['aria-label', 'alt', 'title', 'data-caption']) {
        const node = element.getAttributeNode(attr);
        if (node) update(node);
      }
    }
  }
  const note = document.getElementById('language-note');
  note.hidden = !missing && !failed;
  note.textContent = failed ? 'English could not load. Showing the Chinese version.'
    : missing ? 'Some updated passages are shown in the original Chinese.' : '';
}

document.getElementById('language').onclick = () => {
  const [path, query] = location.hash.split('?');
  const params = new URLSearchParams(query);
  if (english) params.delete('lang');
  else params.set('lang', 'en');
  location.hash = (path || '#/') + (params.size ? '?' + params : '');
};
