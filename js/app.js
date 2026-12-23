// Main application bootstrap

document.addEventListener('DOMContentLoaded', async () => {
  // Navigation
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const screen = btn.dataset.screen;
      if (screen) navigate(screen);
    });
  });

  // Load currency mode
  await loadCurrencyMode();

  // Start at dashboard
  navigate('dashboard');

  // Register Service Worker for offline
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      console.log('SW registered', reg.scope);
    } catch (err) {
      console.warn('SW registration failed', err);
    }
  }
});

// Prevent accidental zoom on double tap (mobile)
let lastTouch = 0;
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouch <= 300) e.preventDefault();
  lastTouch = now;
}, { passive: false });
