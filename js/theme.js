/* Apply the saved theme before the page paints, to avoid a flash. */
(function () {
  try {
    var t = localStorage.getItem('gift-planner-theme');
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  } catch (e) { /* storage unavailable: follow the system theme */ }
})();
