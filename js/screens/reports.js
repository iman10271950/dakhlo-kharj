registerScreen('reports', async (container) => {
  setHeader('گزارش‌ها');
  await loadCurrencyMode();

  const stats = await getDashboardStats();
  const sales = await getSales({ limit: 100 });
  const todayIso = todayStartISO();

  // Last 7 days sales
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekSales = sales.filter(s => new Date(s.createdAt) >= weekAgo);
  const weekTotal = weekSales.reduce((s, x) => s + (x.finalAmount || 0), 0);

  // Month
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthSales = sales.filter(s => new Date(s.createdAt) >= monthStart);
  const monthTotal = monthSales.reduce((s, x) => s + (x.finalAmount || 0), 0);

  // Gross profit overall (from loaded sales)
  let totalGross = 0;
  for (const sale of sales) {
    const items = await db.saleItems.where('saleId').equals(sale.id).toArray();
    for (const item of items) {
      totalGross += (item.totalAmount || 0) - ((item.purchasePriceSnapshot || 0) * item.quantity);
    }
  }

  const products = await getProducts({ onlyActive: true });
  const inventoryValue = products.reduce((s, p) => s + ((p.purchasePrice || 0) * (p.stockQuantity || 0)), 0);

  container.innerHTML = `
    <div class="section-title">خلاصه فروش</div>
    <div class="stats-grid">
      <div class="stat-card">
        <div class="label">امروز</div>
        <div class="value">${money(stats.todaySalesTotal)}</div>
        <div class="text-sm text-muted">${toPersianDigits(stats.todaySalesCount)} فاکتور</div>
      </div>
      <div class="stat-card">
        <div class="label">۷ روز اخیر</div>
        <div class="value">${money(weekTotal)}</div>
        <div class="text-sm text-muted">${toPersianDigits(weekSales.length)} فاکتور</div>
      </div>
      <div class="stat-card">
        <div class="label">این ماه</div>
        <div class="value">${money(monthTotal)}</div>
        <div class="text-sm text-muted">${toPersianDigits(monthSales.length)} فاکتور</div>
      </div>
      <div class="stat-card positive">
        <div class="label">سود ناخالص (کل)</div>
        <div class="value">${money(totalGross)}</div>
      </div>
    </div>

    <div class="section-title">موجودی و طلب</div>
    <div class="stats-grid">
      <div class="stat-card">
        <div class="label">ارزش موجودی (به قیمت خرید)</div>
        <div class="value">${money(inventoryValue)}</div>
      </div>
      <div class="stat-card">
        <div class="label">طلب از مشتریان</div>
        <div class="value">${money(stats.totalReceivables)}</div>
      </div>
      <div class="stat-card">
        <div class="label">موجودی صندوق</div>
        <div class="value">${money(stats.cashBalance)}</div>
      </div>
      <div class="stat-card">
        <div class="label">تعداد کالا</div>
        <div class="value">${toPersianDigits(stats.productCount)}</div>
      </div>
    </div>

    <div class="section-title">آخرین فاکتورها</div>
    <div class="list">
      ${sales.slice(0, 15).map(s => `
        <div class="list-item" onclick="showSaleDetail(${s.id})">
          <div class="list-item-content">
            <div class="list-item-title">فاکتور ${toPersianDigits(s.invoiceNumber)}</div>
            <div class="list-item-sub">${toPersianDateTime(s.createdAt)}</div>
          </div>
          <div class="list-item-right">
            <div class="num">${money(s.finalAmount)}</div>
          </div>
        </div>
      `).join('') || '<div class="empty-state"><p>هنوز فروشی ثبت نشده</p></div>'}
    </div>
  `;
});
