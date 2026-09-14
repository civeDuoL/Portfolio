function goBackToPortfolio() {
  if (window.history.length > 1) {
    window.history.back();
    return;
  }
  window.location.href = 'portfolio.html';
}
