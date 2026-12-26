function initWechat(contact) {
  const trigger = contact.querySelector('button');
  const wechat = document.getElementById('wechat');
  function showWechat(visible) {
    wechat.hidden = !visible;
    trigger.setAttribute('aria-expanded', String(visible));
    if (!visible) return;
    const box = contact.getBoundingClientRect();
    const width = wechat.offsetWidth;
    const center = box.left + (box.width - width) / 2;
    const left = Math.min(center, document.documentElement.clientWidth - width - 12);
    wechat.style.left = (Math.max(12, left) - box.left) + 'px';
    const header = document.querySelector('.site-header').offsetHeight;
    wechat.classList.toggle('below', box.top - header < wechat.offsetHeight && innerHeight - box.bottom > box.top - header);
  }
  contact.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showWechat(true);
  });
  contact.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') showWechat(false);
  });
  trigger.onclick = event => showWechat(event.pointerType === 'mouse' || wechat.hidden);
  trigger.onblur = () => showWechat(false);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !wechat.hidden) showWechat(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!wechat.hidden && !contact.contains(event.target)) showWechat(false);
  });
  window.addEventListener('resize', () => { if (!wechat.hidden) showWechat(true); });
  return () => showWechat(false);
}
