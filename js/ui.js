// UI helpers

const screens = {};
let currentScreen = 'dashboard';
let currencyMode = 'toman';

async function loadCurrencyMode() {
  const s = await getSettings();
  currencyMode = s?.currencyMode || 'toman';
}

function money(rial) {
  return formatMoneySync(rial, currencyMode, true);
}

function moneyShort(rial) {
  return formatMoneySync(rial, currencyMode, false);
}

function setHeader(title, actionsHtml = '') {
  document.getElementById('header-title').textContent = title;
  document.getElementById('header-actions').innerHTML = actionsHtml;
}

function navigate(screenName, params = {}) {
  currentScreen = screenName;
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.screen === screenName ||
      (screenName === 'reports' && btn.dataset.screen === 'more') ||
      (screenName === 'expenses' && btn.dataset.screen === 'more') ||
      (screenName === 'settings' && btn.dataset.screen === 'more'));
  });

  const content = document.getElementById('app-content');
  content.innerHTML = '<div class="empty-state"><div class="icon">⏳</div><p>در حال بارگذاری...</p></div>';

  if (screens[screenName]) {
    screens[screenName](content, params);
  } else {
    content.innerHTML = '<div class="empty-state"><p>صفحه یافت نشد</p></div>';
  }
}

function openModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-overlay" id="modal-overlay"><div class="modal-sheet">${html}</div></div>`;
  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') closeModal();
  });
}

function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
}

function registerScreen(name, renderFn) {
  screens[name] = renderFn;
}
