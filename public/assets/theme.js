// Set the palette before the first paint so saved preferences don't flash.
(() => {
  const preferenceKey = 'quiz-mo-theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function savedTheme() {
    try {
      const theme = localStorage.getItem(preferenceKey);
      return theme === 'light' || theme === 'dark' ? theme : null;
    } catch {
      return null;
    }
  }

  let preference = savedTheme();
  function renderTheme() {
    const dark = (preference || (system.matches ? 'dark' : 'light')) === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    themeColor.content = dark ? '#161719' : '#eaebed';
    document.querySelector('[data-theme-toggle]')?.setAttribute('aria-pressed', String(dark));
  }

  renderTheme();
  document.addEventListener('DOMContentLoaded', renderTheme);
  system.addEventListener('change', renderTheme);
  window.addEventListener('storage', event => {
    if (event.key !== preferenceKey && event.key !== null) return;
    preference = savedTheme();
    renderTheme();
  });

  document.addEventListener('click', event => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(preferenceKey, preference); } catch {}
    renderTheme();
  });
})();

// Standalone mode follows the touch behavior of an installed app.
(() => {
  if (!matchMedia('(display-mode: standalone)').matches && navigator.standalone !== true) return;
  document.documentElement.dataset.standalone = 'true';
  const viewport = document.querySelector('meta[name="viewport"]');
  viewport.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, event => {
      if (event.cancelable) event.preventDefault();
    }, { passive: false });
  }
  for (const type of ['touchstart', 'touchmove']) {
    document.addEventListener(type, event => {
      if (event.touches.length > 1 && event.cancelable) event.preventDefault();
    }, { passive: false });
  }
})();
