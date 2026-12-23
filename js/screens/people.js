registerScreen('people', async (container, params = {}) => {
  setHeader('اشخاص', `<button class="header-btn" onclick="openCustomerForm()">+</button>`);
  await loadCurrencyMode();
  if (params.action === 'add') setTimeout(() => openCustomerForm(), 100);
  await renderCustomerList(container);
});

async function renderCustomerList(container, search = '') {
  const customers = await getCustomers(search);
  container.innerHTML = `
    <div class="search-bar"><input type="text" class="search-input" id="customer-search" placeholder="جستجوی نام یا تلفن..." value="${search}" /></div>
    <div class="list">
      ${customers.length === 0 ? `<div class="empty-state"><div class="icon">👥</div><p>مشتری ثبت نشده</p>
        <button class="btn btn-primary" onclick="openCustomerForm()">افزودن مشتری</button></div>` :
        customers.map(c => `<div class="list-item" onclick="openCustomerForm(${c.id})">
          <div class="list-item-content"><div class="list-item-title">${c.fullName}</div>
          <div class="list-item-sub">${c.phone || 'بدون تلفن'}</div></div>
          <div class="list-item-right">${(c.balance || 0) > 0 ? `<span class="badge badge-warning">${money(c.balance)}</span>` : `<span class="badge badge-success">بدون بدهی</span>`}</div>
        </div>`).join('')}
    </div>`;
  document.getElementById('customer-search')?.addEventListener('input', debounce(async (e) => {
    await renderCustomerList(container, e.target.value);
  }, 300));
}

async function openCustomerForm(id = null) {
  let customer = { fullName: '', phone: '', address: '', notes: '', balance: 0 };
  if (id) customer = await getCustomerById(id) || customer;
  openModal(`
    <div class="modal-header"><div class="modal-title">${id ? 'ویرایش مشتری' : 'مشتری جدید'}</div>
    <button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="form-group"><label class="form-label">نام کامل *</label><input class="form-input" id="c-name" value="${customer.fullName || ''}" /></div>
    <div class="form-group"><label class="form-label">تلفن</label><input class="form-input" id="c-phone" type="tel" value="${customer.phone || ''}" /></div>
    <div class="form-group"><label class="form-label">آدرس</label><input class="form-input" id="c-address" value="${customer.address || ''}" /></div>
    ${id && (customer.balance || 0) > 0 ? `<div class="card mb-12" style="background:#fef3c7;"><div class="text-sm">بدهی فعلی: <strong>${money(customer.balance)}</strong></div>
      <button class="btn btn-sm btn-primary mt-8" onclick="openReceivePayment(${id}, ${customer.balance})">دریافت وجه</button></div>` : ''}
    <button class="btn btn-primary btn-block" onclick="saveCustomerForm(${id || 'null'})">ذخیره</button>
  `);
}

async function saveCustomerForm(id) {
  const name = document.getElementById('c-name').value.trim();
  if (!name) { showToast('نام الزامی است', 'error'); return; }
  await saveCustomer({ id: id || undefined, fullName: name, phone: document.getElementById('c-phone').value.trim(), address: document.getElementById('c-address').value.trim() });
  closeModal(); showToast('مشتری ذخیره شد', 'success'); navigate('people');
}

function openReceivePayment(customerId, currentBalance) {
  const displayBal = currencyMode === 'toman' ? Math.round(currentBalance / 10) : currentBalance;
  openModal(`
    <div class="modal-header"><div class="modal-title">دریافت وجه از مشتری</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="text-sm text-muted mb-12">بدهی فعلی: ${money(currentBalance)}</div>
    <div class="form-group"><label class="form-label">مبلغ دریافتی</label><input class="form-input" id="pay-amount" type="number" min="0" value="${displayBal}" /></div>
    <button class="btn btn-primary btn-block" onclick="receivePayment(${customerId})">ثبت دریافت</button>
  `);
}

async function receivePayment(customerId) {
  const amount = parseMoneyInput(document.getElementById('pay-amount').value, currencyMode);
  if (amount <= 0) { showToast('مبلغ نامعتبر', 'error'); return; }
  const customer = await getCustomerById(customerId);
  if (!customer) return;
  const newBalance = Math.max(0, (customer.balance || 0) - amount);
  await db.transaction('rw', db.customers, db.cashTransactions, async () => {
    await db.customers.update(customerId, { balance: newBalance });
    await db.cashTransactions.add({ amount, type: 'in', description: `دریافت از مشتری: ${customer.fullName}`, relatedType: 'customer_payment', relatedId: customerId, createdAt: new Date().toISOString() });
  });
  closeModal(); showToast('پرداخت ثبت شد', 'success'); navigate('people');
}
