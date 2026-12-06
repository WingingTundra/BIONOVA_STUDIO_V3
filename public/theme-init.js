(function () {
  try {
    if (localStorage.getItem('bionova_theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
