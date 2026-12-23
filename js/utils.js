// Utility functions for DakhloKharj PWA

// Format number with Persian digits and thousand separators
function toPersianDigits(str) {
  const persian = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
  return String(str).replace(/\d/g, d => persian[d]);
}

function toEnglishDigits(str) {
  const persian = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
  const arabic = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  return String(str)
    .replace(/[۰-۹]/g, d => persian.indexOf(d))
    .replace(/[٠-٩]/g, d => arabic.indexOf(d));
}

// Money: always stored as integer Rial
// Display according to settings (default Toman)
async function formatMoney(rialAmount, withUnit = true) {
  const settings = await getSettings();
  const mode = settings?.currencyMode || 'toman';
  let value, unit;

  if (mode === 'toman') {
    value = Math.round(Number(rialAmount) / 10);
    unit = 'تومان';
  } else {
    value = Math.round(Number(rialAmount));
    unit = 'ریال';
  }

  const formatted = value.toLocaleString('fa-IR');
  return withUnit ? `${formatted} ${unit}` : formatted;
}

// Sync version for when settings already known
function formatMoneySync(rialAmount, mode = 'toman', withUnit = true) {
  let value, unit;
  if (mode === 'toman') {
    value = Math.round(Number(rialAmount) / 10);
    unit = 'تومان';
  } else {
    value = Math.round(Number(rialAmount));
    unit = 'ریال';
  }
  const formatted = value.toLocaleString('fa-IR');
  return withUnit ? `${formatted} ${unit}` : formatted;
}

// Parse user input money (assumes Toman by default) → Rial
function parseMoneyInput(input, mode = 'toman') {
  const cleaned = toEnglishDigits(String(input)).replace(/[^\d.-]/g, '');
  const num = parseFloat(cleaned) || 0;
  if (mode === 'toman') return Math.round(num * 10);
  return Math.round(num);
}

// Persian date
function toPersianDate(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(d);
  } catch {
    return d.toLocaleDateString('fa-IR');
  }
}

function toPersianDateTime(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  } catch {
    return d.toLocaleString('fa-IR');
  }
}

function todayStartISO() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

// Debounce
function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

// Simple toast
let toastTimer;
function showToast(message, type = 'info', duration = 2800) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add('hidden');
  }, duration);
}

// Confirm helper
function showConfirm(title, message) {
  return new Promise(resolve => {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-overlay" id="confirm-overlay">
        <div class="modal-sheet" style="max-width:400px;border-radius:16px;margin:auto 16px 40px;">
          <div class="modal-header">
            <div class="modal-title">${title}</div>
          </div>
          <p style="margin-bottom:20px;color:var(--text-muted);">${message}</p>
          <div class="flex gap-8">
            <button class="btn btn-outline btn-block" id="confirm-no">انصراف</button>
            <button class="btn btn-primary btn-block" id="confirm-yes">تأیید</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById('confirm-yes').onclick = () => { root.innerHTML = ''; resolve(true); };
    document.getElementById('confirm-no').onclick = () => { root.innerHTML = ''; resolve(false); };
    document.getElementById('confirm-overlay').onclick = (e) => {
      if (e.target.id === 'confirm-overlay') { root.innerHTML = ''; resolve(false); }
    };
  });
}

// Generate simple internal barcode
function generateBarcode() {
  return 'DK' + Date.now().toString().slice(-9) + Math.floor(Math.random() * 90 + 10);
}
