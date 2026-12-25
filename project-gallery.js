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
	gallery.append(expand);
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
		zoom.textContent = large ? '适应窗口' : '原图大小';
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
			dot.setAttribute('aria-label', isActive ? `当前为第 ${dotIndex + 1} 张图片` : `第 ${dotIndex + 1} 张图片`);
		});
		if (caption) caption.textContent = slides[currentIndex].dataset.caption || '';
		const slide = slides[currentIndex].querySelector('img');
		image.src = slide.src;
		image.alt = slide.alt;
		viewer.querySelector('p').textContent = (currentIndex + 1) + ' / ' + slides.length + ' · ' +
			(slides[currentIndex].dataset.caption || slide.alt);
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

document.querySelectorAll('[data-project-gallery]').forEach(initGallery);
