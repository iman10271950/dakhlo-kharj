registerScreen('dashboard', async (container) => {
  setHeader('خانه');
  await loadCurrencyMode();
  const stats = await getDashboardStats();
  const settings = await getSettings();
  container.innerHTML = `
    <div class="p-12">
      <div class="card" style="background:linear-gradient(135deg,#0f766e,#14b8a6);color:white;">
        <div style="font-size:13px;opacity:0.9;">${settings?.storeName || 'فروشگاه من'}</div>
        <div style="font-size:15px;margin-top:4px;">${toPersianDate()}</div>
      </div>
    </div>
    <div class="stats-grid">
      <div class="stat-card"><div class="label">فروش امروز</div><div class="value">${money(stats.todaySalesTotal)}</div><div class="text-sm text-muted">${toPersianDigits(stats.todaySalesCount)} فاکتور</div></div>
      <div class="stat-card positive"><div class="label">سود ناخالص امروز</div><div class="value">${money(stats.todayGrossProfit)}</div></div>
      <div class="stat-card negative"><div class="label">هزینه امروز</div><div class="value">${money(stats.todayExpenses)}</div></div>
      <div class="stat-card"><div class="label">طلب از مشتریان</div><div class="value">${money(stats.totalReceivables)}</div></div>
      <div class="stat-card"><div class="label">موجودی صندوق</div><div class="value">${money(stats.cashBalance)}</div></div>
      <div class="stat-card ${stats.lowStockCount > 0 ? 'negative' : ''}"><div class="label">کالای کم‌موجود</div><div class="value">${toPersianDigits(stats.lowStockCount)}</div></div>
    </div>
    <div class="section-title">دسترسی سریع</div>
    <div class="quick-actions">
      <button class="quick-btn" onclick="navigate('pos')"><span class="icon">🛒</span>فروش جدید</button>
      <button class="quick-btn" onclick="navigate('products',{action:'add'})"><span class="icon">📦</span>کالای جدید</button>
      <button class="quick-btn" onclick="navigate('people',{action:'add'})"><span class="icon">👤</span>مشتری جدید</button>
      <button class="quick-btn" onclick="navigate('expenses')"><span class="icon">💸</span>ثبت هزینه</button>
    </div>
    ${stats.recentSales.length > 0 ? `
      <div class="section-title">آخرین فروش‌های امروز</div>
      <div class="list">
        ${stats.recentSales.map(s => `
          <div class="list-item" onclick="showSaleDetail(${s.id})">
            <div class="list-item-content">
              <div class="list-item-title">فاکتور ${toPersianDigits(s.invoiceNumber)}</div>
              <div class="list-item-sub">${toPersianDateTime(s.createdAt)}</div>
            </div>
            <div class="list-item-right"><div class="num">${money(s.finalAmount)}</div></div>
          </div>`).join('')}
      </div>` : `
      <div class="empty-state"><div class="icon">🧾</div><p>امروز هنوز فروشی ثبت نشده</p>
      <button class="btn btn-primary" onclick="navigate('pos')">شروع فروش</button></div>`}
  `;
});

async function showSaleDetail(saleId) {
  const sale = await getSaleWithItems(saleId);
  if (!sale) return;
  let customerName = 'مشتری متفرقه';
  if (sale.customerId) {
    const c = await getCustomerById(sale.customerId);
    if (c) customerName = c.fullName;
  }
  openModal(`
    <div class="modal-header"><div class="modal-title">فاکتور ${toPersianDigits(sale.invoiceNumber)}</div>
    <button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="text-sm text-muted mb-12">${toPersianDateTime(sale.createdAt)} · ${customerName}</div>
    ${sale.items.map(i => `<div class="flex-between mb-8"><div><div>${i.productNameSnapshot}</div>
    <div class="text-sm text-muted">${toPersianDigits(i.quantity)} × ${money(i.sellingPriceSnapshot)}</div></div>
    <div class="num">${money(i.totalAmount)}</div></div>`).join('')}
    <hr style="border:none;border-top:1px solid var(--border);margin:12px 0;">
    <div class="flex-between mb-8"><span>جمع</span><span class="num">${money(sale.totalAmount)}</span></div>
    <div class="flex-between mb-8" style="font-weight:700;"><span>مبلغ نهایی</span><span class="num">${money(sale.finalAmount)}</span></div>
    <div class="flex-between mb-8"><span>پرداخت‌شده</span><span class="num">${money(sale.paidAmount)}</span></div>
  `);
}
