// The three exported tracks and the screen recording share the same eight bars.
const demoBarSeconds = 4 * 60 / 104;
if (typeof module !== 'undefined') module.exports = { practiceDemo };
function practiceDemo() {
  return `<figure class="practice-demo" data-practice>
    <video muted playsinline preload="none" width="998" height="658" poster="media/midnight/score.webp"
      src="media/midnight/score.mp4" aria-label="ScoreTandem 钢琴双谱表和 88 键瀑布流录屏"></video>
    <figcaption>
      <span class="demo-label">钢琴跟练 · 104 BPM · 8 小节</span>
      <h3>Midnight Pocket</h3>
      <p>先听钢琴，再切到伴奏跟弹。点击数字跳到对应小节，切换音轨时保留进度。绿色光标标出当前演奏位置。</p>
      <div class="view-switch" role="group" aria-label="选择音轨">
        <button type="button" data-track="mix" aria-pressed="true">原曲</button>
        <button type="button" data-track="target" aria-pressed="false">仅钢琴</button>
        <button type="button" data-track="backing" aria-pressed="false">去钢琴伴奏</button>
      </div>
      <audio controls preload="none" src="media/midnight/mix.wav" aria-label="Midnight Pocket 原曲"></audio>
      <div class="demo-bars" role="group" aria-label="跳转小节">
        ${Array.from({ length: 8 }, (_, i) => `<button type="button" aria-label="跳至第 ${i + 1} 小节">${i + 1}</button>`).join('')}
      </div>
      <div class="demo-tools">
        <label>速度 <select aria-label="跟练速度">
          <option value="0.5">0.5×</option><option value="0.75">0.75×</option>
          <option value="1" selected>1×</option><option value="1.25">1.25×</option>
        </select></label>
        <button type="button" data-loop aria-pressed="false">循环当前小节</button>
      </div>
      <p class="demo-note">录屏使用自制示例曲的原始分轨和参考谱。此处不运行上传分离模型。</p>
      <span role="status"></span>
    </figcaption>
  </figure>`;
}

function initPracticeDemo(root) {
  const audio = root.querySelector('audio');
  const video = root.querySelector('video');
  const tracks = root.querySelectorAll('[data-track]');
  const bars = root.querySelectorAll('.demo-bars button');
  const speed = root.querySelector('select');
  const loop = root.querySelector('[data-loop]');
  const status = root.querySelector('[role="status"]');
  let bar = null, frame, current;
  const positionBar = () => Math.min(bars.length - 1, Math.floor((audio.currentTime + 0.001) / demoBarSeconds));

  function setLoop(index) {
    bar = index;
    loop.setAttribute('aria-pressed', String(bar !== null));
    loop.textContent = translate(bar === null ? '循环当前小节' : '循环第 ' + (bar + 1) + ' 小节');
  }
  function sync() {
    const index = positionBar();
    if (current !== index) {
      bars[current]?.removeAttribute('aria-current');
      bars[index].setAttribute('aria-current', 'true');
      current = index;
    }
    if (video.readyState && Math.abs(video.currentTime - audio.currentTime) > 0.12) {
      video.currentTime = audio.currentTime;
    }
  }
  function tick() {
    if (audio.paused) return;
    if (bar !== null && !audio.seeking && audio.currentTime >= (bar + 1) * demoBarSeconds - 0.012) {
      audio.currentTime = bar * demoBarSeconds;
    }
    sync();
    frame = requestAnimationFrame(tick);
  }
  function pauseVideo() {
    cancelAnimationFrame(frame);
    video.pause();
  }
  audio.addEventListener('playing', () => {
    video.playbackRate = audio.playbackRate;
    video.play().catch(() => { if (video.error) status.textContent = translate('录屏暂时无法播放，仍可试听音轨。'); });
    cancelAnimationFrame(frame);
    tick();
  });
  for (const event of ['pause', 'waiting', 'emptied']) audio.addEventListener(event, pauseVideo);
  audio.addEventListener('ended', () => {
    if (bar === bars.length - 1 && root.offsetWidth) {
      audio.currentTime = bar * demoBarSeconds;
      audio.play().catch(() => setLoop(null));
    }
  });
  audio.addEventListener('seeked', () => {
    if (bar !== null && (audio.currentTime < bar * demoBarSeconds - 0.02 ||
        audio.currentTime >= (bar + 1) * demoBarSeconds)) setLoop(null);
    sync();
  });
  audio.addEventListener('ratechange', () => { video.playbackRate = audio.playbackRate; });
  audio.addEventListener('error', () => { status.textContent = translate('这条音轨暂时无法播放，请切换音轨重试。'); });
  video.addEventListener('loadeddata', sync);
  bars.forEach((button, i) => button.addEventListener('click', () => {
    if (bar !== null) setLoop(i);
    for (const media of [audio, video]) {
      if (!media.readyState) {
        media.preload = 'auto';
        media.load();
      }
    }
    audio.currentTime = i * demoBarSeconds;
    sync();
  }));
  sync();
  loop.addEventListener('click', () => {
    setLoop(bar === null ? positionBar() : null);
  });
  speed.addEventListener('change', () => {
    audio.defaultPlaybackRate = audio.playbackRate = Number(speed.value);
  });
  tracks.forEach(button => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true' && !audio.error) return;
    const position = audio.ended ? 0 : audio.currentTime;
    const resume = !audio.paused;
    status.textContent = '';
    tracks.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    audio.setAttribute('aria-label', 'Midnight Pocket ' + button.textContent);
    audio.src = 'media/midnight/' + button.dataset.track + '.wav';
    audio.currentTime = position;
    if (resume) audio.play().catch(error => {
      if (error.name !== 'AbortError') status.textContent = translate('请点击播放继续试听。');
    });
  }));
}
