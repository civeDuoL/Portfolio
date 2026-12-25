// Only reviewed public assets belong here. Never publish files from reports automatically.
const projectGalleries = new Map([
	['rizhi', {
		folder: 'rizhi/v1.4.0', note: 'Windows v1.4.0 · 测试环境示例数据',
		slides: [
			['tasks.png', '在一天的时间线上查看任务、时长和完成状态'],
			['voice-tasks.png', '将一句话拆成三项任务，保存前逐项确认'],
			['move.png', '预览改期对后续任务的影响，检查时间冲突'],
			['writing.png', '在当天的安排之外，写下生活记录'],
			['insights.png', '按类别对比计划时长和实际用时']
		]
	}],
	['pianote', {
		folder: 'pianote', note: '桌面预览版 · Unity 运行画面',
		slides: [
			['MainMenu.png', '从主菜单进入练习、曲谱制作或钢琴档案'],
			['SongList.png', '浏览曲库，筛选曲目并选择演奏模式'],
			['Settings.png', '调整分辨率、音量和界面语言']
		]
	}],
	['pocket-practice', {
		folder: 'scoretandem', note: '示例曲目 · Midnight Pocket',
		slides: [
			['piano.png', '对照五线谱和钢琴瀑布流，定位需要重练的小节'],
			['guitar.png', '用吉他六线谱查看弦位、品位和时值'],
			['drums.png', '跟随下落的鼓点，辨认各个鼓件的击打时机'],
			['player.png', '切换原曲、伴奏与单独声部，调整练习速度']
		]
	}],
	['mir-agent', {
		folder: 'mir-agent', note: '本地检索 · 使用作品集介绍作为示例资料',
		slides: [
			['report.png', '从问题查看候选检索词、匹配段落和 PDF 页码'],
			['catalog.png', '在文献库中按关键词查找资料，预览首次匹配的页面']
		]
	}],
	['bbhf', {
		folder: 'bbhf', note: '微信小程序 DEMO',
		slides: [
			['bbhf-02.svg', '查看今日状态、连续打卡天数和个人目标'],
			['bbhf-03.svg', '为运动小组设置周期挑战和共同目标'],
			['bbhf-04.svg', '在个人页管理资料、运动小组和打卡历史'],
			['bbhf-01.svg', '小程序图标 · 两个人一起完成运动目标']
		]
	}]
]);

function galleryMarkup(project, gallery) {
	const { folder, slides, note } = gallery;
	return `<div class="work-image project-gallery showcase-gallery gallery-${escapeHTML(project.id)}" data-project-gallery>
		<div class="gallery-viewport"><div class="project-gallery__track">
			${slides.map(([file, caption], i) => `<figure class="project-gallery__slide" data-caption="${escapeHTML(caption)}">
				<img ${i ? 'data-src' : 'src'}="images/${folder}/${file}" alt="${escapeHTML(project.name + ' · ' + caption)}" draggable="false" decoding="async">
			</figure>`).join('')}
		</div></div>
		<div class="gallery-copy"><small>${escapeHTML(note)}</small><p class="project-gallery__caption" aria-live="polite"></p></div>
		<div class="gallery-controls">
			<button class="project-gallery__arrow project-gallery__arrow--prev" type="button" aria-label="查看上一张图片">‹</button>
			<div class="project-gallery__dots">${slides.map(() => '<span class="project-gallery__dot"></span>').join('')}</div>
			<button class="project-gallery__arrow project-gallery__arrow--next" type="button" aria-label="查看下一张图片">›</button>
		</div>
	</div>`;
}

function initGallery(gallery) {
	const track = gallery.querySelector('.project-gallery__track');
	const slides = Array.from(gallery.querySelectorAll('.project-gallery__slide'));
	const dots = Array.from(gallery.querySelectorAll('.project-gallery__dot'));
	const previousButton = gallery.querySelector('.project-gallery__arrow--prev');
	const nextButton = gallery.querySelector('.project-gallery__arrow--next');
	const caption = gallery.querySelector('.project-gallery__caption');
	let currentIndex = 0;

	if (!track || !previousButton || !nextButton || !slides.length || dots.length !== slides.length) return;
	const expand = document.createElement('button');
	expand.type = 'button';
	expand.className = 'gallery-expand';
	expand.textContent = '放大查看';
	expand.setAttribute('aria-haspopup', 'dialog');
	(gallery.querySelector('.gallery-controls') || gallery).append(expand);
	const viewer = document.createElement('dialog');
	viewer.className = 'gallery-viewer';
	viewer.setAttribute('aria-label', '项目截图');
	viewer.innerHTML = `<div><button type="button" data-prev>上一张</button><button type="button" data-next>下一张</button>
		<button type="button" data-zoom aria-pressed="false">原图大小</button><button type="button" data-close autofocus>关闭</button></div>
		<div class="gallery-stage" tabindex="0"><img alt=""></div><p aria-live="polite"></p>`;
	gallery.after(viewer);
	const image = viewer.querySelector('img');
	const zoom = viewer.querySelector('[data-zoom]');
	function setSize(large) {
		zoom.setAttribute('aria-pressed', String(large));
		zoom.textContent = translate(large ? '适应窗口' : '原图大小');
		image.classList.toggle('natural', large);
		image.parentElement.scrollTo(0, 0);
	}

	const showSlide = (index) => {
		currentIndex = Math.max(0, Math.min(index, slides.length - 1));
		track.style.transform = `translateX(-${currentIndex * 100}%)`;
		slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== currentIndex)));
		dots.forEach((dot, dotIndex) => {
			const isActive = dotIndex === currentIndex;
			dot.classList.toggle('active', isActive);
			dot.setAttribute('aria-current', String(isActive));
			dot.setAttribute('aria-label', translate(isActive ? `当前为第 ${dotIndex + 1} 张图片` : `第 ${dotIndex + 1} 张图片`));
		});
		if (caption) caption.textContent = slides[currentIndex].dataset.caption || '';
		const slide = slides[currentIndex].querySelector('img');
		if (!slide.hasAttribute('src')) slide.src = slide.dataset.src;
		image.src = slide.src;
		image.alt = slide.alt;
		viewer.querySelector('p').textContent = [(currentIndex + 1) + ' / ' + slides.length,
			gallery.querySelector('.gallery-copy small')?.textContent, slides[currentIndex].dataset.caption || slide.alt]
			.filter(Boolean).join(' · ');
		setSize(false);
		const focused = document.activeElement;
		previousButton.disabled = currentIndex === 0;
		nextButton.disabled = currentIndex === slides.length - 1;
		if (previousButton.disabled && focused === previousButton) nextButton.focus({ preventScroll: true });
		if (nextButton.disabled && focused === nextButton) previousButton.focus({ preventScroll: true });
	};

	previousButton.addEventListener('click', () => showSlide(currentIndex - 1));
	nextButton.addEventListener('click', () => showSlide(currentIndex + 1));
	const move = delta => showSlide((currentIndex + delta + slides.length) % slides.length);
	expand.addEventListener('click', () => viewer.showModal());
	viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
	viewer.querySelector('[data-prev]').addEventListener('click', () => move(-1));
	viewer.querySelector('[data-next]').addEventListener('click', () => move(1));
	zoom.addEventListener('click', () => setSize(!image.classList.contains('natural')));
	viewer.addEventListener('close', () => setSize(false));
	viewer.addEventListener('keydown', event => {
		if (event.target === image.parentElement && image.classList.contains('natural')) return;
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		move(event.key === 'ArrowRight' ? 1 : -1);
	});

	showSlide(0);
}

if (typeof module !== 'undefined') module.exports = { projectGalleries };
if (typeof document !== 'undefined') document.querySelectorAll('[data-project-gallery]').forEach(initGallery);
