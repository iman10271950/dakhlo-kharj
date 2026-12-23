registerScreen('products', async (container, params = {}) => {
  setHeader('کالاها', `<button class="header-btn" onclick="openProductForm()">+</button>`);
  await loadCurrencyMode();
  if (params.action === 'add') setTimeout(() => openProductForm(), 100);
  await renderProductList(container);
});

async function renderProductList(container, search = '') {
  const products = await getProducts({ search, onlyActive: true });
  container.innerHTML = `
    <div class="search-bar"><input type="text" class="search-input" id="product-search" placeholder="جستجوی نام یا بارکد..." value="${search}" /></div>
    <div class="list">
      ${products.length === 0 ? `<div class="empty-state"><div class="icon">📦</div><p>کالایی ثبت نشده</p>
        <button class="btn btn-primary" onclick="openProductForm()">افزودن کالا</button></div>` :
        products.map(p => {
          const isLow = (p.stockQuantity || 0) <= (p.minimumStock || 0);
          return `<div class="list-item ${isLow ? 'low-stock' : ''}" onclick="openProductForm(${p.id})">
            <div class="list-item-content"><div class="list-item-title">${p.name}</div>
            <div class="list-item-sub">موجودی: ${toPersianDigits(p.stockQuantity || 0)}${isLow ? ' ⚠️' : ''}</div></div>
            <div class="list-item-right"><div class="num">${money(p.sellingPrice)}</div></div></div>`;
        }).join('')}
    </div>`;
  document.getElementById('product-search')?.addEventListener('input', debounce(async (e) => {
    await renderProductList(container, e.target.value);
  }, 300));
}

async function openProductForm(id = null) {
  let product = { name: '', barcode: '', purchasePrice: 0, sellingPrice: 0, stockQuantity: 0, minimumStock: 0, unit: 'عدد', isActive: true };
  if (id) product = await getProductById(id) || product;
  const categories = await db.categories.toArray();
  const purchaseDisplay = currencyMode === 'toman' ? Math.round((product.purchasePrice || 0) / 10) : (product.purchasePrice || 0);
  const sellingDisplay = currencyMode === 'toman' ? Math.round((product.sellingPrice || 0) / 10) : (product.sellingPrice || 0);
  openModal(`
    <div class="modal-header"><div class="modal-title">${id ? 'ویرایش کالا' : 'کالای جدید'}</div>
    <button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="form-group"><label class="form-label">نام کالا *</label><input class="form-input" id="p-name" value="${product.name || ''}" /></div>
    <div class="form-group"><label class="form-label">بارکد</label><input class="form-input" id="p-barcode" value="${product.barcode || ''}" placeholder="خالی = تولید خودکار" /></div>
    <div class="form-group"><label class="form-label">دسته‌بندی</label><select class="form-select" id="p-category"><option value="">—</option>
      ${categories.map(c => `<option value="${c.id}" ${product.categoryId === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
    <div class="flex gap-12">
      <div class="form-group" style="flex:1"><label class="form-label">قیمت خرید</label><input class="form-input" id="p-purchase" type="number" min="0" value="${purchaseDisplay}" /></div>
      <div class="form-group" style="flex:1"><label class="form-label">قیمت فروش</label><input class="form-input" id="p-selling" type="number" min="0" value="${sellingDisplay}" /></div>
    </div>
    <div class="flex gap-12">
      <div class="form-group" style="flex:1"><label class="form-label">موجودی</label><input class="form-input" id="p-stock" type="number" min="0" value="${product.stockQuantity || 0}" /></div>
      <div class="form-group" style="flex:1"><label class="form-label">حداقل موجودی</label><input class="form-input" id="p-minstock" type="number" min="0" value="${product.minimumStock || 0}" /></div>
    </div>
    <button class="btn btn-primary btn-block" onclick="saveProductForm(${id || 'null'})">ذخیره</button>
  `);
}

async function saveProductForm(id) {
  const name = document.getElementById('p-name').value.trim();
  if (!name) { showToast('نام کالا الزامی است', 'error'); return; }
  try {
    await saveProduct({
      id: id || undefined, name,
      barcode: document.getElementById('p-barcode').value.trim() || null,
      categoryId: parseInt(document.getElementById('p-category').value) || null,
      purchasePrice: parseMoneyInput(document.getElementById('p-purchase').value, currencyMode),
      sellingPrice: parseMoneyInput(document.getElementById('p-selling').value, currencyMode),
      stockQuantity: parseFloat(document.getElementById('p-stock').value) || 0,
      minimumStock: parseFloat(document.getElementById('p-minstock').value) || 0,
      unit: 'عدد', isActive: true
    });
    closeModal(); showToast('کالا ذخیره شد', 'success'); navigate('products');
  } catch (err) { showToast(err.message || 'خطا', 'error'); }
}
