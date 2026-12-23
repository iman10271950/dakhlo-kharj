registerScreen('more', async (container) => {
  setHeader('بیشتر');
  await loadCurrencyMode();
  container.innerHTML = `
    <div class="list" style="padding-top:12px;">
      <div class="list-item" onclick="navigate('expenses')"><div class="list-item-content"><div class="list-item-title">💸 هزینه‌ها</div><div class="list-item-sub">ثبت و مشاهده هزینه‌ها</div></div></div>
      <div class="list-item" onclick="navigate('reports')"><div class="list-item-content"><div class="list-item-title">📊 گزارش‌ها</div><div class="list-item-sub">فروش، سود، موجودی</div></div></div>
      <div class="list-item" onclick="navigate('settings')"><div class="list-item-content"><div class="list-item-title">⚙️ تنظیمات</div><div class="list-item-sub">فروشگاه، واحد پول، پشتیبان</div></div></div>
      <div class="list-item" onclick="doBackup()"><div class="list-item-content"><div class="list-item-title">💾 پشتیبان‌گیری</div><div class="list-item-sub">دانلود فایل پشتیبان</div></div></div>
      <div class="list-item" onclick="doRestore()"><div class="list-item-content"><div class="list-item-title">📥 بازیابی پشتیبان</div><div class="list-item-sub">بارگذاری فایل پشتیبان</div></div></div>
    </div>
    <div class="text-center text-muted text-sm" style="padding:24px;">دخل‌وخرج · نسخه ۱.۰<br>نرم‌افزار آفلاین فروشگاهی</div>`;
});

registerScreen('expenses', async (container) => {
  setHeader('هزینه‌ها', `<button class="header-btn" onclick="openExpenseForm()">+</button>`);
  await loadCurrencyMode();
  const expenses = await getExpenses(30);
  container.innerHTML = `<div class="list" style="padding-top:12px;">
    ${expenses.length === 0 ? `<div class="empty-state"><div class="icon">💸</div><p>هزینه‌ای ثبت نشده</p>
      <button class="btn btn-primary" onclick="openExpenseForm()">ثبت هزینه</button></div>` :
      expenses.map(e => `<div class="list-item"><div class="list-item-content"><div class="list-item-title">${e.title}</div>
        <div class="list-item-sub">${e.category || ''} · ${toPersianDateTime(e.createdAt)}</div></div>
        <div class="list-item-right"><div class="num" style="color:var(--danger)">${money(e.amount)}</div></div></div>`).join('')}
  </div>`;
});

function openExpenseForm() {
  openModal(`<div class="modal-header"><div class="modal-title">ثبت هزینه</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="form-group"><label class="form-label">عنوان *</label><input class="form-input" id="e-title" placeholder="مثلاً اجاره، برق" /></div>
    <div class="form-group"><label class="form-label">مبلغ *</label><input class="form-input" id="e-amount" type="number" min="0" /></div>
    <div class="form-group"><label class="form-label">دسته‌بندی</label><select class="form-select" id="e-category">
      <option>اجاره</option><option>قبض (برق/گاز/آب)</option><option>اینترنت</option><option>حمل‌ونقل</option><option>حقوق</option><option>سایر</option></select></div>
    <button class="btn btn-primary btn-block" onclick="saveExpense()">ثبت</button>`);
}
async function saveExpense() {
  const title = document.getElementById('e-title').value.trim();
  const amount = parseMoneyInput(document.getElementById('e-amount').value, currencyMode);
  if (!title || amount <= 0) { showToast('عنوان و مبلغ الزامی است', 'error'); return; }
  await addExpense({ title, amount, category: document.getElementById('e-category').value });
  closeModal(); showToast('هزینه ثبت شد', 'success'); navigate('expenses');
}

registerScreen('settings', async (container) => {
  setHeader('تنظیمات');
  const s = await getSettings();
  await loadCurrencyMode();
  container.innerHTML = `<div class="p-12">
    <div class="form-group"><label class="form-label">نام فروشگاه</label><input class="form-input" id="s-name" value="${s?.storeName || ''}" /></div>
    <div class="form-group"><label class="form-label">تلفن فروشگاه</label><input class="form-input" id="s-phone" value="${s?.storePhone || ''}" /></div>
    <div class="form-group"><label class="form-label">آدرس</label><input class="form-input" id="s-address" value="${s?.storeAddress || ''}" /></div>
    <div class="form-group"><label class="form-label">واحد نمایش پول</label><select class="form-select" id="s-currency">
      <option value="toman" ${s?.currencyMode === 'toman' ? 'selected' : ''}>تومان</option>
      <option value="rial" ${s?.currencyMode === 'rial' ? 'selected' : ''}>ریال</option></select></div>
    <div class="form-group"><label class="form-label" style="display:flex;align-items:center;gap:8px;">
      <input type="checkbox" id="s-negstock" ${s?.allowNegativeStock ? 'checked' : ''} /> اجازه فروش با موجودی منفی</label></div>
    <button class="btn btn-primary btn-block" onclick="saveSettingsForm()">ذخیره تنظیمات</button></div>`;
});
async function saveSettingsForm() {
  await saveSettings({ storeName: document.getElementById('s-name').value.trim(), storePhone: document.getElementById('s-phone').value.trim(),
    storeAddress: document.getElementById('s-address').value.trim(), currencyMode: document.getElementById('s-currency').value,
    allowNegativeStock: document.getElementById('s-negstock').checked });
  await loadCurrencyMode(); showToast('تنظیمات ذخیره شد', 'success'); navigate('settings');
}
async function doBackup() {
  try {
    const json = await exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `dakhlo-kharj-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url); showToast('فایل پشتیبان دانلود شد', 'success');
  } catch (err) { showToast('خطا در پشتیبان‌گیری', 'error'); }
}
function doRestore() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json';
  input.onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const ok = await showConfirm('بازیابی پشتیبان', 'تمام داده‌های فعلی پاک می‌شوند. ادامه می‌دهید؟');
    if (!ok) return;
    try { await importBackup(await file.text()); showToast('بازیابی موفق', 'success'); navigate('dashboard');
    } catch (err) { showToast('فایل نامعتبر', 'error'); }
  };
  input.click();
}
