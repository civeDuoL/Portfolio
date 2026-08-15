document.querySelectorAll('[data-project-gallery]').forEach((gallery) => {
	const track = gallery.querySelector('.project-gallery__track');
	const dots = Array.from(gallery.querySelectorAll('.project-gallery__dot'));
	const previousButton = gallery.querySelector('.project-gallery__arrow--prev');
	const nextButton = gallery.querySelector('.project-gallery__arrow--next');
	let currentIndex = 0;

	if (!track || !previousButton || !nextButton || dots.length === 0) return;

	const showSlide = (index) => {
		currentIndex = Math.max(0, Math.min(index, dots.length - 1));
		track.style.transform = `translateX(-${currentIndex * 100}%)`;
		dots.forEach((dot, dotIndex) => {
			const isActive = dotIndex === currentIndex;
			dot.classList.toggle('active', isActive);
			dot.setAttribute('aria-label', isActive ? `当前为第 ${dotIndex + 1} 张图片` : `第 ${dotIndex + 1} 张图片`);
		});
		previousButton.disabled = currentIndex === 0;
		nextButton.disabled = currentIndex === dots.length - 1;
	};

	previousButton.addEventListener('click', () => showSlide(currentIndex - 1));
	nextButton.addEventListener('click', () => showSlide(currentIndex + 1));

	showSlide(0);
});
