let cart = [];
let selectedCustomer = null;

registerScreen('pos', async (container) => {
  setHeader('فروش', `<button class="header-btn" onclick="clearCart()" title="خالی کردن سبد">🗑️</button>`);
  await loadCurrencyMode();
  renderPos(container);
});

function renderPos(container) {
  const subtotal = cart.reduce((s, i) => s + (i.unitPrice * i.quantity - (i.discount || 0)), 0);
  container.innerHTML = `
    <div class="search-bar"><input type="text" class="search-input" id="pos-search" placeholder="جستجوی کالا یا بارکد..." autocomplete="off" /></div>
    <div id="pos-search-results" class="list" style="display:none;"></div>
    <div class="pos-cart" id="pos-cart">
      ${cart.length === 0 ? `<div class="empty-state"><div class="icon">🛒</div><p>سبد خرید خالی است<br>کالا را جستجو کنید یا بارکد بزنید</p></div>` :
        cart.map((item, idx) => `
          <div class="pos-item">
            <div class="pos-item-info"><div class="pos-item-name">${item.name}</div>
            <div class="pos-item-price">${money(item.unitPrice)} × ${toPersianDigits(item.quantity)}</div></div>
            <div class="pos-qty">
              <button onclick="changeQty(${idx}, -1)">−</button>
              <span>${toPersianDigits(item.quantity)}</span>
              <button onclick="changeQty(${idx}, 1)">+</button>
            </div>
            <button class="btn btn-sm" style="background:#fee2e2;color:#991b1b;border:none;" onclick="removeFromCart(${idx})">×</button>
          </div>`).join('')}
    </div>
    ${cart.length > 0 ? `
      <div class="pos-footer">
        ${selectedCustomer ? `<div class="flex-between mb-8 text-sm"><span>مشتری: <strong>${selectedCustomer.fullName}</strong></span>
          <button class="btn btn-sm btn-outline" onclick="selectedCustomer=null;renderPos(document.getElementById('app-content'))">حذف</button></div>` :
          `<button class="btn btn-outline btn-sm mb-8" onclick="openCustomerPicker()">انتخاب مشتری (اختیاری)</button>`}
        <div class="pos-total-row"><span>جمع کل</span><span class="amount num">${money(subtotal)}</span></div>
        <button class="btn btn-primary btn-block" onclick="openCheckout()">تسویه حساب</button>
      </div>` : ''}`;
  const searchInput = document.getElementById('pos-search');
  if (searchInput) {
    searchInput.focus();
    searchInput.addEventListener('input', debounce(async (e) => {
      const q = e.target.value.trim();
      const resultsEl = document.getElementById('pos-search-results');
      if (!q) { resultsEl.style.display = 'none'; resultsEl.innerHTML = ''; return; }
      const products = await getProducts({ search: q, onlyActive: true });
      resultsEl.style.display = 'block';
      if (products.length === 0) {
        resultsEl.innerHTML = `<div class="list-item"><div class="list-item-content"><div class="list-item-title">کالایی یافت نشد</div></div></div>`;
        return;
      }
      resultsEl.innerHTML = products.slice(0, 8).map(p => `
        <div class="list-item" onclick="addToCart(${p.id})">
          <div class="list-item-content"><div class="list-item-title">${p.name}</div>
          <div class="list-item-sub">موجودی: ${toPersianDigits(p.stockQuantity || 0)} · ${money(p.sellingPrice)}</div></div>
          <div class="list-item-right"><span class="badge badge-info">+</span></div>
        </div>`).join('');
    }, 250));
    searchInput.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter') {
        const q = searchInput.value.trim();
        if (!q) return;
        const byBarcode = await getProductByBarcode(q);
        if (byBarcode) { addToCart(byBarcode.id); searchInput.value = ''; document.getElementById('pos-search-results').style.display = 'none'; }
      }
    });
  }
}

async function addToCart(productId) {
  const product = await getProductById(productId);
  if (!product) return;
  const existing = cart.find(i => i.productId === productId);
  if (existing) existing.quantity += 1;
  else cart.push({ productId: product.id, name: product.name, unitPrice: product.sellingPrice || 0, quantity: 1, discount: 0 });
  showToast(`${product.name} اضافه شد`, 'success', 1500);
  renderPos(document.getElementById('app-content'));
  const search = document.getElementById('pos-search');
  if (search) { search.value = ''; const res = document.getElementById('pos-search-results'); if (res) res.style.display = 'none'; }
}

function changeQty(idx, delta) {
  if (!cart[idx]) return;
  cart[idx].quantity += delta;
  if (cart[idx].quantity <= 0) cart.splice(idx, 1);
  renderPos(document.getElementById('app-content'));
}
function removeFromCart(idx) { cart.splice(idx, 1); renderPos(document.getElementById('app-content')); }
function clearCart() { if (cart.length === 0) return; cart = []; selectedCustomer = null; showToast('سبد خالی شد'); renderPos(document.getElementById('app-content')); }

async function openCustomerPicker() {
  const customers = await getCustomers();
  openModal(`<div class="modal-header"><div class="modal-title">انتخاب مشتری</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <button class="btn btn-outline btn-block mb-12" onclick="closeModal();openNewCustomerFromPos()">+ مشتری جدید</button>
    <div class="list" style="padding:0;">${customers.length === 0 ? '<div class="text-center text-muted">مشتری ثبت نشده</div>' :
      customers.map(c => `<div class="list-item" onclick="selectCustomer(${c.id})"><div class="list-item-content"><div class="list-item-title">${c.fullName}</div>
      <div class="list-item-sub">${c.phone || ''}</div></div></div>`).join('')}</div>`);
}
async function selectCustomer(id) { selectedCustomer = await getCustomerById(id); closeModal(); renderPos(document.getElementById('app-content')); }
function openNewCustomerFromPos() {
  openModal(`<div class="modal-header"><div class="modal-title">مشتری جدید</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="form-group"><label class="form-label">نام کامل *</label><input class="form-input" id="new-cust-name" /></div>
    <div class="form-group"><label class="form-label">تلفن</label><input class="form-input" id="new-cust-phone" type="tel" /></div>
    <button class="btn btn-primary btn-block" onclick="saveNewCustomerFromPos()">ذخیره و انتخاب</button>`);
}
async function saveNewCustomerFromPos() {
  const name = document.getElementById('new-cust-name').value.trim();
  if (!name) { showToast('نام الزامی است', 'error'); return; }
  const id = await saveCustomer({ fullName: name, phone: document.getElementById('new-cust-phone').value.trim() });
  selectedCustomer = await getCustomerById(id); closeModal(); showToast('مشتری اضافه شد', 'success'); renderPos(document.getElementById('app-content'));
}
function openCheckout() {
  if (cart.length === 0) return;
  const subtotal = cart.reduce((s, i) => s + (i.unitPrice * i.quantity - (i.discount || 0)), 0);
  openModal(`<div class="modal-header"><div class="modal-title">تسویه حساب</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="card mb-12"><div class="flex-between"><span>جمع کل</span><strong class="num">${money(subtotal)}</strong></div></div>
    <div class="form-group"><label class="form-label">تخفیف فاکتور</label><input class="form-input" id="checkout-discount" type="number" min="0" value="0" /></div>
    <div class="form-group"><label class="form-label">مبلغ پرداختی</label><input class="form-input" id="checkout-paid" type="number" min="0" value="${Math.round(subtotal / (currencyMode === 'toman' ? 10 : 1))}" /></div>
    <div class="form-group"><label class="form-label">روش پرداخت</label><select class="form-select" id="checkout-method">
      <option value="cash">نقدی</option><option value="card">کارتخوان</option><option value="credit">نسیه</option><option value="mixed">ترکیبی</option></select></div>
    <div id="checkout-remaining" class="text-sm text-muted mb-12"></div>
    <button class="btn btn-primary btn-block" onclick="completeSale()">ثبت فروش</button>`);
  const updateRemaining = () => {
    const disc = parseMoneyInput(document.getElementById('checkout-discount').value, currencyMode);
    const paid = parseMoneyInput(document.getElementById('checkout-paid').value, currencyMode);
    const final = Math.max(0, subtotal - disc);
    const rem = Math.max(0, final - paid);
    const el = document.getElementById('checkout-remaining');
    el.innerHTML = rem > 0 ? `<span style="color:var(--danger)">باقیمانده (نسیه): ${money(rem)}</span>${!selectedCustomer ? '<br><span style="color:var(--warning)">برای نسیه باید مشتری انتخاب شود</span>' : ''}` : '<span style="color:var(--success)">پرداخت کامل</span>';
  };
  document.getElementById('checkout-discount').addEventListener('input', updateRemaining);
  document.getElementById('checkout-paid').addEventListener('input', updateRemaining);
  updateRemaining();
}
async function completeSale() {
  try {
    const subtotal = cart.reduce((s, i) => s + (i.unitPrice * i.quantity - (i.discount || 0)), 0);
    const discount = parseMoneyInput(document.getElementById('checkout-discount').value, currencyMode);
    const paid = parseMoneyInput(document.getElementById('checkout-paid').value, currencyMode);
    const method = document.getElementById('checkout-method').value;
    const final = Math.max(0, subtotal - discount);
    const remaining = Math.max(0, final - paid);
    if (remaining > 0 && !selectedCustomer) { showToast('برای فروش نسیه باید مشتری انتخاب شود', 'error'); return; }
    const result = await createSale({
      items: cart.map(i => ({ productId: i.productId, quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount || 0 })),
      customerId: selectedCustomer?.id || null, discountAmount: discount, paidAmount: paid, paymentMethod: method
    });
    cart = []; selectedCustomer = null; closeModal();
    showToast(`فاکتور ${toPersianDigits(result.invoiceNumber)} ثبت شد`, 'success');
    navigate('dashboard');
  } catch (err) { showToast(err.message || 'خطا در ثبت فروش', 'error'); }
}
