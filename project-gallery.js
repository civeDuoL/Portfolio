function initGallery(gallery) {
	const track = gallery.querySelector('.project-gallery__track');
	const slides = Array.from(gallery.querySelectorAll('.project-gallery__slide'));
	const dots = Array.from(gallery.querySelectorAll('.project-gallery__dot'));
	const previousButton = gallery.querySelector('.project-gallery__arrow--prev');
	const nextButton = gallery.querySelector('.project-gallery__arrow--next');
	const caption = gallery.querySelector('.project-gallery__caption');
	let currentIndex = 0;

	if (!track || !previousButton || !nextButton || slides.length === 0 || dots.length !== slides.length) return;

	const showSlide = (index) => {
		currentIndex = Math.max(0, Math.min(index, slides.length - 1));
		track.style.transform = `translateX(-${currentIndex * 100}%)`;
		slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== currentIndex)));
		dots.forEach((dot, dotIndex) => {
			const isActive = dotIndex === currentIndex;
			dot.classList.toggle('active', isActive);
			dot.setAttribute('aria-label', isActive ? `当前为第 ${dotIndex + 1} 张图片` : `第 ${dotIndex + 1} 张图片`);
		});
		if (caption) caption.textContent = slides[currentIndex].dataset.caption || '';
		const focused = document.activeElement;
		previousButton.disabled = currentIndex === 0;
		nextButton.disabled = currentIndex === slides.length - 1;
		if (previousButton.disabled && focused === previousButton) nextButton.focus({ preventScroll: true });
		if (nextButton.disabled && focused === nextButton) previousButton.focus({ preventScroll: true });
	};

	previousButton.addEventListener('click', () => showSlide(currentIndex - 1));
	nextButton.addEventListener('click', () => showSlide(currentIndex + 1));

	showSlide(0);
}

document.querySelectorAll('[data-project-gallery]').forEach(initGallery);
