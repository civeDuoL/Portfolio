import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir = mkdtempSync(join(tmpdir(), 'portfolio-check-'));
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless', '--mute-audio', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-pipe', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
const pending = new Map();
const errors = [];
let networkRequests = 0;
let counter = 0, buffer = '', sessionId;
chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
  const parts = (buffer + chunk).split('\0');
  buffer = parts.pop();
  for (const message of parts) {
    const event = JSON.parse(message);
    if (event.method === 'Network.requestWillBeSent' && /^https?:/.test(event.params.request.url)) networkRequests++;
    if (event.method === 'Runtime.exceptionThrown') errors.push(event.params.exceptionDetails.exception.description);
    if (event.id) {
      pending.get(event.id)?.(event);
      pending.delete(event.id);
    }
  }
});
async function send(method, params = {}) {
  const id = ++counter;
  const response = new Promise(resolve => pending.set(id, resolve));
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  const { result, error } = await response;
  if (error) throw Error(error.message);
  return result;
}
async function evaluate(expression, userGesture = false) {
  const res = await send('Runtime.evaluate', { expression, userGesture, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw Error(res.exceptionDetails.exception.description);
  return res.result.value;
}
const settle = 'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))';
async function act(command) {
  await evaluate(command + ';' + settle);
  assert.deepEqual(errors, []);
}
async function snap(name) {
  if (process.argv.includes('--screenshots')) {
    const { data } = await send('Page.captureScreenshot');
    writeFileSync(join(dir, name + '.png'), Buffer.from(data, 'base64'));
  }
}
async function checkCredits() {
  const count = await evaluate('document.querySelectorAll(".project-credits a").length');
  for (let i = 0; i < count; i++) {
    // Pace repeated same-document navigations to avoid browser flood protection.
    await new Promise(resolve => setTimeout(resolve, 110));
    await evaluate(`new Promise((resolve, reject) => {
      const link = document.querySelectorAll('.project-credits a')[${i}];
      if (link.hash === location.hash) { link.click(); resolve(true); return; }
      const timer = setTimeout(() => reject(Error('No navigation for ' + link.hash)), 3000);
      window.addEventListener('hashchange', () => { clearTimeout(timer); resolve(true); }, { once: true });
      link.click();
    })`);
    await act('void 0');
    assert.ok(await evaluate(`(() => {
      const a = document.querySelectorAll(".project-credits a")[${i}];
      const params = new URLSearchParams(location.hash.split('?')[1]);
      const focused = document.activeElement;
      const box = focused.getBoundingClientRect();
      return a.hash === location.hash && params.get('work') === a.textContent &&
        focused.closest('.report-section')?.dataset.chapter === params.get('chapter') &&
        focused.parentElement.classList.contains('report-body') &&
        focused.parentElement.children[a.dataset.entry] === focused && box.top < innerHeight && box.bottom > 0;
    })()`), 'credit destination ' + await evaluate('location.hash + " / " + document.activeElement.className'));
  }
  return count;
}
async function checkShowcase(width) {
  for (const id of ['pianote', 'amt', 'mir-agent']) {
    await act(`location.hash="/project-${id}?focus=algorithm&chapter=results"`);
    const root = 'document.querySelector("[data-comparison]")';
    assert.ok(await evaluate(root + '.querySelector(".comparison-plot").offsetWidth > 0'), id);
    await act(root + '.scrollIntoView({block:"center",behavior:"instant"})');
    assert.ok(await evaluate('document.body.scrollWidth <= document.documentElement.clientWidth'));
    await snap('plot-' + id + width);
    await act(root + '.querySelector("button:last-child").click()');
    assert.ok(await evaluate(root + '.querySelector("table").offsetWidth > 0'));
    assert.equal(await evaluate(root + '.querySelector(".comparison-plot").offsetWidth'), 0);
    await act(root + '.querySelector("button:first-child").click()');
    assert.equal(await evaluate(root + '.querySelector("table").offsetWidth'), 0);
  }
  await act('location.hash="/project-pocket-practice?focus=product"');
  await act('document.querySelector(".project-actions a").click()');
  assert.equal(await evaluate('document.activeElement.dataset.chapter'), 'progress');
  await act('document.querySelector("[data-practice]").scrollIntoView({block:"center",behavior:"instant"})');
  const demo = await evaluate(`(async () => {
    const root = document.querySelector('[data-practice]');
    const audio = root.querySelector('audio'), video = root.querySelector('video');
    const waitFor = async condition => {
      for (let i = 0; i < 100; i++) {
        if (condition()) return;
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      throw Error(JSON.stringify({src:audio.currentSrc, pos:audio.currentTime, video:video.currentTime,
        paused:audio.paused, error:audio.error?.message || video.error?.message}));
    };
    const idle = audio.paused && video.paused;
    root.querySelector('.demo-bars button:nth-child(2)').click();
    await waitFor(() => audio.readyState >= 2 && audio.paused && audio.currentTime > 2.29 &&
      Math.abs(audio.currentTime - video.currentTime) < 0.25);
    await audio.play();
    await waitFor(() => video.currentTime > 0 && !video.paused);
    const speed = root.querySelector('select');
    speed.value = '0.75';
    speed.dispatchEvent(new Event('change'));
    audio.currentTime = 3;
    await waitFor(() => !audio.seeking && Math.abs(audio.currentTime - video.currentTime) < 0.25);
    for (const name of ['target','backing','mix']) {
      const before = audio.currentTime;
      root.querySelector('[data-track=' + name + ']').click();
      await waitFor(() => audio.currentSrc.endsWith(name + '.wav') && audio.readyState >= 2 &&
        !audio.paused && audio.currentTime >= before - 0.05 && audio.playbackRate === 0.75);
    }
    audio.currentTime = 4.35;
    await waitFor(() => !audio.seeking);
    root.querySelector('[data-loop]').click();
    await waitFor(() => audio.currentTime > 2.29 && audio.currentTime < 2.7);
    root.querySelector('.demo-bars button:nth-child(5)').click();
    await waitFor(() => root.querySelector('.demo-bars [aria-current]').textContent === '5' &&
      root.querySelector('[data-loop]').getAttribute('aria-pressed') === 'true' &&
      audio.currentTime > 9 && !audio.paused && Math.abs(audio.currentTime - video.currentTime) < 0.25);
    return idle && video.videoWidth > 0 && audio.duration > 18 && video.playbackRate === 0.75;
  })()`, true);
  assert.ok(demo);
  await snap('practice' + width);
  await act('location.hash="/portfolio"');
  assert.ok(await evaluate('Array.from(document.querySelectorAll("[data-practice] :is(audio,video)")).every(m=>m.paused)'));
  for (const [id, count] of Object.entries({rizhi:5, bbhf:4, pianote:3, 'pocket-practice':4, 'mir-agent':2})) {
    await act(`location.hash="/project-${id}"`);
    assert.equal(await evaluate('document.querySelectorAll(".project-gallery__slide img[src]").length'), 1);
    assert.equal(await evaluate(`(async () => {
      const images = [...document.querySelectorAll('.project-gallery__slide img')];
      for (const [index, img] of images.entries()) {
        if (index) document.querySelector('.project-gallery__arrow--next').click();
        await img.decode();
        const viewport = img.closest('.gallery-viewport');
        if (!img.alt || !img.naturalWidth || img.width !== viewport.clientWidth || img.height !== viewport.clientHeight) return index;
      }
      for (let i = 1; i < images.length; i++) document.querySelector('.project-gallery__arrow--prev').click();
      return images.length;
    })()`), count, id + ' images at ' + width);
    if (id === 'rizhi') assert.ok(await evaluate('document.querySelector(".project-gallery img").src.includes("/v1.4.0/tasks.png")'));
    assert.ok(await evaluate('document.querySelector(".gallery-controls").offsetHeight < 80'), 'gallery controls wrap at ' + width);
    await snap('gallery-' + id + width);
    await act('document.querySelector(".project-gallery__arrow--next").click();document.querySelector(".gallery-expand").click()');
    assert.ok(await evaluate('document.querySelector(".gallery-viewer").open'));
    await evaluate('document.querySelector(".gallery-viewer img").decode().then(()=>true)');
    await snap('viewer-' + id + width);
    await send('Input.dispatchKeyEvent', {type:'keyDown',key:'ArrowRight',code:'ArrowRight'});
    assert.equal(await evaluate(`document.querySelectorAll(".project-gallery__dot")[${2 % count}].getAttribute("aria-current")`), 'true');
    await act('document.querySelector("[data-zoom]").click()');
    assert.ok(await evaluate('document.querySelector(".gallery-viewer img").classList.contains("natural")'));
    await act('document.querySelector(".gallery-viewer [data-close]").click()');
    assert.ok(await evaluate('!document.querySelector(".gallery-viewer").open'));
    if (id === 'pianote') {
      await act('document.querySelector(".related-projects").scrollIntoView({block:"center",behavior:"instant"})');
      await snap('related-' + width);
    }
  }
  console.log('showcase passed', width);
}
async function checkJobEditor(width) {
  const fill = (selector, value) => act(`(() => {
    const field = document.querySelector("${selector}");
    field.value = ${JSON.stringify(value)};
    field.dispatchEvent(new Event("input"));
  })()`);
  await act('location.hash="/portfolio"');
  const beforeEditor = networkRequests;
  await act('document.querySelector(".job-open").click()');
  assert.ok(await evaluate('document.querySelector("#job-editor").open'));
  await act('document.querySelector("[data-job-sample]").click()');
  assert.equal(await evaluate('document.querySelector(".job-rank strong").textContent'), '幸福肥拜拜');
  await snap('job-order-' + width);
  await act('document.querySelector(".job-rank").click()');
  assert.ok(await evaluate('document.querySelector("#job-list blockquote").offsetHeight > 0'));
  assert.ok(await evaluate('document.querySelector("#job-editor").scrollWidth <= document.querySelector("#job-editor").clientWidth'));
  await snap('job-editor-' + width);
  await fill('#job-text', '软件开发工程师，测试企业 PRIVATE123，sample@example.invalid，<b>云函数</b>，React');
  const hash = '#/portfolio?focus=development&pick=bbhf';
  assert.equal(await evaluate('document.querySelector("#job-link").value'), hash);
  assert.ok(await evaluate('document.querySelector("#job-missing").textContent.includes("React")'));
  await act('[...document.querySelectorAll("#job-skills button")].find(b => b.textContent==="云函数").click()');
  assert.equal(await evaluate('document.querySelector("#job-link").value'), '#/portfolio?focus=development');
  await act('[...document.querySelectorAll("#job-skills button")].find(b => b.textContent==="云函数").click()');
  await fill('#job-site', 'https://example.org/?private=123');
  assert.ok(await evaluate('document.querySelector("[data-job-copy]").disabled && !document.querySelector("#job-link").value'));
  await fill('#job-site', 'https://example.org/portfolio/');
  await act('document.querySelector("[data-job-copy]").click()');
  assert.equal(await evaluate('window.copied'), 'https://example.org/portfolio/' + hash);
  assert.equal(await evaluate('document.querySelector("[data-job-preview]").hash'), hash);
  assert.equal(await evaluate('location.hash'), '#/portfolio');
  assert.ok(await evaluate('!document.body.innerText.includes("PRIVATE123") && !document.body.innerHTML.includes("PRIVATE123")'));
  assert.ok(await evaluate('![localStorage,sessionStorage].some(store=>JSON.stringify(store).includes("PRIVATE123"))'));
  await act('document.querySelector("#job-role").value="algorithm";document.querySelector("#job-role").dispatchEvent(new Event("change"))');
  assert.equal(await evaluate('document.querySelector("#job-link").value'), 'https://example.org/portfolio/#/portfolio?focus=algorithm');
  await act('document.querySelector("[data-job-clear]").click()');
  assert.equal(await evaluate('document.querySelector("#job-link").value'), '#/portfolio');
  await fill('#job-text', 'PRIVATE123：其他行业的职位');
  assert.equal(await evaluate('document.querySelector("#job-link").value'), '#/portfolio');
  await act('document.querySelector("[data-job-close]").click()');
  assert.ok(await evaluate('!document.querySelector("#job-text").value && !document.querySelector("#job-link").value'));
  assert.equal(networkRequests, beforeEditor, 'editing or copying should not request any web resources');
  await act(`location.hash="${hash}"`);
  assert.equal(await evaluate('document.querySelector(".project-card").dataset.project'), 'bbhf');
  await act('document.querySelector(".portfolio-main [data-copy]").click()');
  assert.equal(await evaluate('window.copied'), hash);
  await act('document.querySelector(".project-card").click()');
  assert.ok(await evaluate('document.querySelector(".next-project").hash.includes("pick=bbhf")'));
  await act('document.querySelector(".chapter-links a").click()');
  await act('document.activeElement.querySelector("[data-copy]").click()');
  assert.equal(await evaluate('window.copied'), await evaluate('location.hash'));
  assert.ok(await evaluate('location.hash.includes("pick=bbhf&chapter=")'));
  await act('document.querySelector("[data-nav=about]").click()');
  await checkPersonalPage('about');
  await act('document.querySelector("[data-nav=home]").click()');
  await checkPersonalPage('home');
  await act('document.querySelector("[data-nav=portfolio]").click()');
  assert.equal(await evaluate('location.hash'), hash);
  assert.equal(await evaluate('document.querySelector(".project-card").dataset.project'), 'bbhf');
  await act('document.querySelector(".job-reset").click()');
  assert.equal(await evaluate('location.hash'), '#/portfolio?focus=development');
  assert.ok(await evaluate('document.querySelector(".job-reset").hidden'));
  await act('location.hash="/portfolio?focus=development&pick=missing.bbhf.bbhf.amt"');
  assert.equal(await evaluate('location.hash'), hash);
  await act('document.querySelector(".portfolio-main [data-focus=product]").click()');
  assert.equal(await evaluate('location.hash'), '#/portfolio?focus=product');
  console.log('job matching passed', width);
}
// Compare visible content, title, print header and fixed project links across all entry paths.
const personalPages = new Map();
async function checkPersonalPage(page, en = false) {
  const key = '#/' + (page === 'about' ? 'about' : '') + (en ? '?lang=en' : '');
  assert.equal(await evaluate('location.hash'), key);
  const snapshot = await evaluate(`(() => {
    const view = document.querySelector('main.is-active');
    return {
      title: document.title, print: document.querySelector('.print-heading').textContent,
      text: view.textContent, selected: !!view.querySelector('[aria-current]'),
      links: [...view.querySelectorAll('a:not(.primary-action)')].map(a=>a.hash)
    };
  })()`);
  assert.equal(snapshot.selected, false);
  if (!personalPages.has(key)) personalPages.set(key, snapshot);
  assert.deepEqual(snapshot, personalPages.get(key));
}

async function checkQuality() {
  console.log(dir);
  assert.equal(await evaluate('typeof window.portfolioEnglish'), 'undefined');
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'reduce' }
  ] });
  await act('document.querySelector("#language").click()');
  await evaluate(`(async () => {
    for(let i=0; i<100 && document.documentElement.lang!=='en'; i++) await new Promise(r=>setTimeout(r,30));
  })()`);
  assert.equal(await evaluate('document.documentElement.lang'), 'en');
  assert.equal(await evaluate('translate("更新后的原文尚无翻译")'), '更新后的原文尚无翻译');
  assert.equal(await evaluate('document.documentElement.dataset.theme'), 'dark');
  assert.equal(await evaluate('document.activeElement.dataset.chapter'), 'results');
  await act('document.querySelector("#theme").click()');
  assert.equal(await evaluate('document.documentElement.dataset.theme'), 'light');
  await act('document.querySelector("#theme").click()');
  assert.equal(await evaluate('localStorage.getItem("portfolio-theme")'), 'dark');
  const missing = new Set();
  for (const width of [320,390,768,1440]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 990, deviceScaleFactor: 1, mobile: false });
    for (const role of ['all','algorithm','product','development']) {
      const ids = await evaluate(`recommendations(projects, "${role}").map(p=>p.id)`);
      for (const route of ['', 'about', 'portfolio', ...ids.map(id => 'project-' + id)]) {
        // Legacy links also trigger replaceState. Pace the loop below Chrome's navigation limit.
        await new Promise(resolve => setTimeout(resolve, 75));
        await act(`location.hash='/${route}?focus=${role}&lang=en'`);
        if (!route || route === 'about') await checkPersonalPage(route || 'home', true);
        else assert.equal(await evaluate('location.hash.split("?")[0]'), '#/' + route);
        const content = await evaluate(`(() => {
          const view = document.querySelector('main.is-active');
          const header = document.querySelector('.site-header');
          const remaining = [...view.querySelectorAll('*')].flatMap(el =>
            [...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue.trim())
              .concat([el.getAttribute('aria-label'),el.getAttribute('alt')]))
            .filter(v=>v && /[一-鿿]/.test(v) && !v.includes('@') && !/\\d{8}/.test(v));
          const body = view.querySelector('.hero-copy') || view;
          return { remaining, fits: [...view.querySelectorAll('.perspectives a:not([hidden])')].every(a=>a.scrollWidth<=a.clientWidth) &&
            document.body.scrollWidth <= document.documentElement.clientWidth &&
            header.scrollWidth <= header.clientWidth && body.scrollWidth <= body.clientWidth,
            widths: [header,body,document.body].map(el=>[el.clientWidth,el.scrollWidth]),
            lost: [...view.querySelectorAll('a[href^="#/"]')].some(a=>!a.hash.includes('lang=en')) };
        })()`);
        content.remaining.forEach(v=>missing.add(v));
        if (role === 'all' && ['', 'portfolio', 'project-pianote', 'about'].includes(route)) await snap('en-' + (route || 'home') + width);
        assert.ok(content.fits && !content.lost, JSON.stringify({width, role, route, ...content}));
      }
    }
    console.log('English layouts passed',width);
  }
  assert.deepEqual([...missing], []);
  await act('location.hash="/portfolio?focus=development&pick=bbhf.pianote&lang=en"');
  assert.equal(await evaluate('document.querySelector(".project-card").dataset.project'), 'bbhf');
  await act('document.querySelector(".project-card").click()');
  await act('document.querySelector(".project-credits a").click()');
  assert.ok(await evaluate('location.hash.includes("pick=bbhf.pianote") && !!document.activeElement.closest(".report-body")'),
    await evaluate('location.hash + " / " + document.activeElement.className'));
  await act('document.querySelector("#language").click()');
  assert.equal(await evaluate('document.documentElement.lang'), 'zh-CN');
  assert.ok(await evaluate('!!document.activeElement.closest(".report-body")'));
  await act('location.hash="/project-pianote?focus=algorithm&chapter=results"');
  await send('Emulation.setEmulatedMedia', { media:'print' });
  await act('void 0');
  assert.ok(await evaluate(`document.querySelector('.comparison table').offsetWidth>0 &&
    !document.querySelector('.site-header').offsetWidth && !document.querySelector('.comparison-plot').offsetWidth`));
  for (const route of ['project-pianote', 'portfolio', 'about', '']) {
    await act(`location.hash='/${route}'`);
    assert.equal(await evaluate('[...document.querySelectorAll("main")].filter(el=>el.offsetHeight).length'),1);
    const {data} = await send('Page.printToPDF', {preferCSSPageSize:true});
    assert.ok(data.length > 5000);
    if (process.argv.includes('--screenshots')) writeFileSync(join(dir, (route || 'home') + '.pdf'), Buffer.from(data,'base64'));
  }
  console.log('language, theme, anchors and print passed');
}
async function run() {
  const { targetInfos } = await send('Target.getTargets');
  const page = targetInfos.find(t => t.type === 'page');
  sessionId = (await send('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.navigate', { url: new URL('../index.html#/project-pianote?focus=algorithm&chapter=results', import.meta.url).href });
  await evaluate('document.readyState==="complete" ? true : new Promise(resolve=>window.addEventListener("load",()=>resolve(true)))');
  await act('void 0');
  const count = await evaluate('projects.length');
  assert.ok(await evaluate(`projectIcon({id:'unlisted',name:'示例项目'}).includes('>示</span>')`));
  assert.ok(await evaluate(`projectIcon({id:'unlisted',name:'<test>'}).includes('&lt;')`));
  assert.equal(await evaluate('document.activeElement.dataset.chapter'), 'results');
  assert.equal(await evaluate('document.querySelector(".project-case h1").textContent'), 'Pianote');
  if (process.argv.includes('--quality')) {
    await checkQuality();
    return;
  }
  // Keep the real clipboard untouched while testing both success and failure.
  await evaluate('Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { window.copied = value; } } }); true');
  console.log(dir, count);
  for (const width of [1440, 390, 320, 768]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 990, deviceScaleFactor: 1, mobile: false });
    await checkJobEditor(width);
    await checkShowcase(width);
    await act('location.hash="/portfolio?focus=algorithm"');
    for (const focus of ['algorithm','product','development','all']) {
      await act(`document.querySelector('.portfolio-main [data-focus="${focus}"]').click()`);
      const ids = await evaluate('Array.from(document.querySelectorAll(".project-card"), a => a.dataset.project)');
      await evaluate('Promise.all([...document.querySelectorAll(".project-icon img")].map(img => img.decode())).then(()=>true)');
      assert.ok((await evaluate('document.querySelector(".portfolio-heading p:last-child").textContent')).startsWith(ids.length + ' 个项目'));
      const excluded = { algorithm: ['rizhi','bbhf'], product: ['amt','mir-agent'], development: ['amt','musicsearch'], all: [] };
      for (const id of excluded[focus]) assert.ok(!ids.includes(id), focus + ' should omit ' + id);
      assert.deepEqual(ids, await evaluate(`recommendations(projects,"${focus}").map(p=>p.id)`));
      if (focus === 'all') assert.equal(ids.length, count);
      assert.equal(await evaluate('document.querySelector(".portfolio-main [aria-current]").dataset.focus'), focus);
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".project-grid")).gridTemplateColumns.split(" ").length'), 2);
      for (const n of [3,4,2]) {
        await act(`document.querySelector('.column-picker [value="${n}"]').click()`);
        // Let container queries update the title font after the grid changes width.
        await evaluate(settle);
        assert.equal(await evaluate('getComputedStyle(document.querySelector(".project-grid")).gridTemplateColumns.split(" ").length'), n);
        assert.ok(await evaluate('document.body.scrollWidth <= document.documentElement.clientWidth'));
        if (process.argv.includes('--screenshots')) {
          await act('document.querySelector(".project-grid").scrollIntoView({block:"start",behavior:"instant"})');
          await act('window.scrollBy({top:-95,behavior:"instant"})');
          await snap('cards-' + focus + '-' + n + '-' + width);
          await act('window.scrollTo({top:0,behavior:"instant"})');
        }
        const issues = await evaluate(`(() => {
          const failures = [], aligned = new Map();
          for (const card of document.querySelectorAll('.project-card')) {
            const bounds = card.getBoundingClientRect();
            let bottom = bounds.top;
            const fail = why => failures.push(card.dataset.project + ' ' + why);
            for (const el of card.querySelectorAll('.card-row > *')) {
              const rect = el.getBoundingClientRect();
              if (!rect.height) continue;
              if (rect.top < bottom - 1 || rect.bottom > bounds.bottom + 1) fail('overlap ' + el.className);
              if (el.scrollWidth > el.clientWidth + 1) fail('overflow ' + el.className);
              bottom = rect.bottom;
              const key = bounds.top + '/' + (el.classList[0] || el.tagName);
              if (aligned.has(key) && Math.abs(rect.top - aligned.get(key)) > 1) fail('alignment ' + key);
              aligned.set(key, rect.top);
            }
            const project = projects.find(p => p.id === card.dataset.project);
            const size = card.querySelector('.card-row').clientWidth;
            if (${n} === 2 && size < 110) fail('default grid hides introduction');
            const icon = card.querySelector('.project-icon');
            const image = icon.querySelector('img');
            const iconBox = icon.getBoundingClientRect();
            const identity = card.querySelector('.project-card__identity');
            if (!iconBox.width || Math.abs(iconBox.width - iconBox.height) > 1 || !parseFloat(getComputedStyle(icon).borderRadius)) fail('icon shape');
            if (image ? !image.naturalWidth : !icon.textContent.trim()) fail('missing icon');
            if (size >= 110 && identity.getBoundingClientRect().left < iconBox.right) fail('icon alignment');
            if (size >= 110) {
              if (!card.querySelector('.project-card__summary').offsetHeight) fail('hidden summary');
              if (project.subtitle && !identity.querySelector('p')?.offsetHeight) fail('hidden subtitle');
              if (card.querySelector('li') && !card.querySelector('li').offsetHeight) fail('hidden tags');
            }
            const title = card.querySelector('h3');
            if (project.id === 'pocket-practice' && title.offsetHeight > 2 * parseFloat(getComputedStyle(title).lineHeight) + 1)
              fail('broken project name');
          }
          return failures;
        })()`);
        assert.deepEqual(issues, [], [width, focus, n, ...issues].join(' '));
      }
      await act('document.querySelector(".portfolio-main [data-copy]").click()');
      assert.equal(await evaluate('window.copied'), await evaluate('location.hash'));
      await act('document.querySelector(".project-card").click()');
      assert.equal(await evaluate('document.querySelector(".detail-main [aria-current]").dataset.focus'), focus);
      assert.equal(await evaluate('document.querySelector(".next-project").hash.split("?")[0]'), '#/project-' + ids[1]);
      if (focus === 'product') await snap('product' + width);
      if (focus === 'development' && await evaluate('!!document.querySelector(".project-case .project-gallery")')) {
        await act('document.querySelector(".project-case .project-gallery__arrow--next").click()');
        assert.equal(await evaluate('document.querySelectorAll(".project-case .project-gallery__dot")[1].classList.contains("active")'), true);
      }
      await act('document.querySelector(".back-button").click()');
      assert.equal(await evaluate('document.querySelector(".portfolio-main [aria-current]").dataset.focus'), focus);
      const top = await evaluate('recommendations(projects,"all").slice(0,2).map(p=>"#/project-"+p.id)');
      await act('document.querySelector("[data-nav=about]").click()');
      await checkPersonalPage('about');
      if (focus === 'all') {
        assert.equal(await evaluate('document.querySelectorAll(".contact-links a").length'), 0);
        assert.equal(await evaluate('document.querySelectorAll(".contact-links > span").length'), 2);
        assert.ok(await evaluate('document.querySelector(".wechat-contact button").innerText.includes("A13293078065")'));
        await act('document.querySelector(".wechat-contact").scrollIntoView({block:"center",behavior:"instant"})');
        const pos = await evaluate('(() => { const b=document.querySelector(".wechat-contact button").getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2} })()');
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...pos });
        await act('void 0');
        assert.ok(await evaluate('!document.querySelector("#wechat").hidden'));
        await evaluate('document.querySelector("#wechat img").decode().then(()=>true)');
        assert.ok(await evaluate('(() => {const b=document.querySelector("#wechat img").getBoundingClientRect();return b.width>100 && b.top>=0 && b.bottom<=innerHeight && b.left>=0 && b.right<=innerWidth})()'));
        await snap('wechat' + width);
        await send('Input.dispatchMouseEvent', { type:'mouseMoved', x: 0, y: 0 });
        await act('void 0');
        assert.ok(await evaluate('document.querySelector("#wechat").hidden'));
        await send('Emulation.setTouchEmulationEnabled', { enabled: true });
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pos] });
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await act('void 0');
        assert.ok(await evaluate('!document.querySelector("#wechat").hidden'));
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 8, y: 150 }] });
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await act('void 0');
        assert.ok(await evaluate('document.querySelector("#wechat").hidden'));
        await send('Emulation.setTouchEmulationEnabled', { enabled: false });
      }
      assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".featured-projects a"), a => a.hash)'), top);
      assert.ok(await evaluate('document.body.scrollWidth <= document.documentElement.clientWidth'));
      if (focus === 'development') await snap('about' + width);
      await act('document.querySelector(".featured-projects a").click()');
      assert.equal(await evaluate('location.hash'), top[0]);
      await act('document.querySelector(".brand").click()');
      await checkPersonalPage('home');
      if (focus === 'algorithm') await snap('home' + width);
      const direction = focus === 'all' ? 'algorithm' : focus;
      await act(`document.querySelector('[data-direction="${direction}"]').click()`);
      assert.equal(await evaluate('location.hash'), '#/portfolio?focus=' + direction);
    }
    await act('location.hash="/portfolio"');
    let creditLinks = 0;
    for (let i = 0; i < count; i++) {
      await act(`document.querySelectorAll(".project-card")[${i}].click()`);
      const full = await evaluate('document.body.scrollWidth');
      assert.ok(full <= await evaluate('document.documentElement.clientWidth'), 'overflow ' + width + ' ' + await evaluate('location.hash'));
      assert.ok(await evaluate('document.querySelector(".project-case h1").innerText'));
      creditLinks += await checkCredits();
      await act('document.querySelector(".chapter-links a")?.click()');
      if (await evaluate('!!document.querySelector(".chapter-links a")')) {
        assert.equal(await evaluate('document.activeElement.dataset.chapter'), await evaluate('new URLSearchParams(location.hash.split("?")[1]).get("chapter")'));
        await act('document.activeElement.querySelector("[data-copy]").click()');
        assert.equal(await evaluate('window.copied'), await evaluate('location.hash'));
      }
      await act('document.querySelector(".back-button").click()');
    }
    // Exercise every role-specific detail, including projects below the first row.
    let combinations = count;
    for (const role of ['algorithm', 'product', 'development']) {
      const ids = await evaluate(`recommendations(projects, "${role}").map(p => p.id)`);
      for (const id of ids) {
        await act(`location.hash="/project-${id}?focus=${role}"`);
        const detail = await evaluate(`(() => {
          const sections = [...document.querySelectorAll('.report-section')];
          return {
            name: document.querySelector('.project-case h1')?.innerText,
            sections: sections.map(s => s.dataset.chapter),
            headings: sections.map(s => s.querySelector('h2').innerText),
            destinations: [...document.querySelectorAll('.related-link, .next-project')].map(a => a.hash),
            links: [...document.querySelectorAll('.chapter-links a')].map(a => a.dataset.target),
            fits: document.body.scrollWidth <= document.documentElement.clientWidth
          };
        })()`);
        assert.ok(detail.fits && detail.name, role + '/' + id);
        assert.equal(new Set(detail.destinations).size, detail.destinations.length);
        for (const hash of detail.destinations) {
          assert.ok(ids.some(other => other !== id && hash === '#/project-' + other + '?focus=' + role), hash);
        }
        assert.deepEqual(detail.sections, detail.links);
        assert.ok(detail.headings.every(Boolean));
        if (id === 'amt' || id === 'pianote') {
          assert.ok(detail.sections.indexOf('progress') < detail.sections.indexOf('results'));
        }
        if (id === 'musicsearch') assert.ok(!detail.sections.includes('results'));
        if (id === 'amt' || id === 'pianote' && role === 'product') {
          await act('window.scrollTo({top:0,behavior:"instant"})');
          await snap('credits-' + id + width);
        }
        creditLinks += await checkCredits();
        if (id === 'pianote' && role === 'product' || id === 'amt' && role === 'algorithm') {
          await act('document.querySelector(".chapter-links a").click()');
          assert.equal(await evaluate('document.querySelector(".chapter-links [aria-current]").dataset.target'), detail.sections[0]);
          await snap(id + '-' + role + width);
        }
        combinations++;
      }
    }
    assert.ok(creditLinks > 0);
    console.log('passed', width, combinations, 'project views,', creditLinks, 'credit links');
  }
  await act('location.hash="/project-rizhi?focus=algorithm&chapter=development"');
  assert.equal(await evaluate('location.hash'), '#/project-rizhi?chapter=development');
  assert.equal(await evaluate('document.activeElement.dataset.chapter'), 'development');
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".detail-toolbar [data-focus]:not([hidden])"), a=>a.dataset.focus)'), ['all','product','development']);
  await act('location.hash="/project-mir-agent?focus=product"');
  assert.equal(await evaluate('location.hash'), '#/project-mir-agent');
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".detail-toolbar [data-focus]:not([hidden])"), a=>a.dataset.focus)'), ['all','algorithm','development']);
  await act('location.hash="/portfolio?focus=development"');
  await act('window.scrollTo({top: document.body.scrollHeight, behavior: "instant"})');
  const y = await evaluate('scrollY');
  assert.ok(y > 0);
  await act('document.querySelector(".project-card:last-child").click()');
  await act('document.querySelector(".project-footer .back-button").click()');
  assert.equal(await evaluate('scrollY'), y);
  assert.equal(await evaluate('document.activeElement.matches(".project-card:last-child")'), true);
  await act('document.querySelector(".project-card:last-child").click()');
  await evaluate('new Promise(resolve => { window.addEventListener("hashchange", () => resolve(true), { once:true }); history.back(); })');
  assert.equal(await evaluate('scrollY'), y);
  await act('location.hash="/project-pianote?focus=algorithm&chapter=results"');
  await act('document.querySelector(".related-link[href*=project-amt]").click()');
  assert.equal(await evaluate('location.hash'), '#/project-amt?focus=algorithm');
  await act('document.querySelector(".related-link[href*=project-pianote]").click()');
  assert.equal(await evaluate('location.hash'), '#/project-pianote?focus=algorithm');
  await act('location.hash="/project-pianote?focus=algorithm&chapter=results"');
  assert.equal(await evaluate('document.activeElement.dataset.chapter'), 'results');
  await snap('results');
  await act('document.activeElement.querySelector(".case-kicker a").click()');
  assert.equal(await evaluate('location.hash'), '#/project-pianote?focus=algorithm');
  assert.equal(await evaluate('scrollY'), 0);
  await act('document.querySelector(".next-project").click()');
  assert.equal(await evaluate('location.hash.endsWith("?focus=algorithm")'), true);
  await act('navigator.clipboard.writeText = async () => { throw Error("blocked") }; document.querySelector(".detail-toolbar [data-copy]").click()');
  assert.equal(await evaluate('document.querySelector("#manual-copy input").value'), await evaluate('location.hash'));
  await act('document.querySelector("#manual-copy button").click()');
  await act('location.hash="/project-pocket-practice?focus=product"');
  assert.equal(await evaluate('document.querySelector(".project-case h1").innerText'), 'ScoreTandem');
  await act('document.querySelector(".brand").click()');
  await checkPersonalPage('home');
  await act('document.querySelector(".primary-action").click()');
  assert.equal(await evaluate('location.hash'), '#/portfolio?focus=product');
  await act(`document.querySelector('.column-picker [value="4"]').click()`);
  await act('document.querySelector(".project-card").click()');
  await act(`document.querySelector('.detail-main [data-focus="development"]').click()`);
  await act('document.querySelector(".back-button").click()');
  assert.equal(await evaluate('location.hash'), '#/portfolio?focus=development');
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".project-grid")).gridTemplateColumns.split(" ").length'), 4);
  await act('location.hash="/portfolio?focus=unknown"');
  assert.equal(await evaluate('document.querySelector(".portfolio-main [aria-current]").dataset.focus'), 'all');
  await act('document.querySelector(".job-open").click()');
  await act('document.querySelector("[data-job-sample]").click()');
  await act('document.querySelector("[data-job-copy]").click()');
  assert.ok(await evaluate('document.querySelector("#job-feedback").textContent.includes("手动复制")'));
  await act('document.querySelector("[data-job-close]").click()');
  await send('Page.navigate', {url:'about:blank'});
  await send('Page.navigate', {url:new URL('../index.html#/portfolio?focus=development&pick=bbhf.pianote', import.meta.url).href});
  await evaluate('document.readyState==="complete" ? true : new Promise(resolve=>window.addEventListener("load",()=>resolve(true)))');
  await act('void 0');
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".project-card")].slice(0,2).map(a=>a.dataset.project)'), ['bbhf','pianote']);
  assert.ok(await evaluate('!document.querySelector("#job-text").value'));
  console.log('direct application link passed');
}
const timer = setTimeout(() => chrome.kill(), 250000);
try {
  await run();
} finally {
  clearTimeout(timer);
  chrome.kill();
}
