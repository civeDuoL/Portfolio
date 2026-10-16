function goBackToPortfolio() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const navigateBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    window.location.href = 'portfolio.html';
  };

  if (reduceMotion) {
    navigateBack();
    return;
  }

  document.body.classList.add('page-exit');
  window.setTimeout(navigateBack, 240);
}
