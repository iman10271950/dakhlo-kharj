// DakhloKharj - IndexedDB with Dexie
const db = new Dexie('DakhloKharjDB');

db.version(1).stores({
  products: '++id, name, barcode, categoryId, isActive',
  categories: '++id, name',
  customers: '++id, fullName, phone',
  sales: '++id, invoiceNumber, customerId, createdAt, paymentStatus',
  saleItems: '++id, saleId, productId',
  expenses: '++id, category, createdAt',
  cashTransactions: '++id, type, createdAt',
  settings: 'id'
});

async function initDB() {
  const settingsCount = await db.settings.count();
  if (settingsCount === 0) {
    await db.settings.put({
      id: 1,
      storeName: 'فروشگاه من',
      storePhone: '',
      storeAddress: '',
      currencyMode: 'toman',
      receiptFooter: 'با تشکر از خرید شما',
      allowNegativeStock: false,
      nextInvoiceNumber: 1001,
      createdAt: new Date().toISOString()
    });
  }
  const catCount = await db.categories.count();
  if (catCount === 0) {
    await db.categories.bulkAdd([
      { name: 'عمومی', description: '' },
      { name: 'خوراکی', description: '' },
      { name: 'پوشاک', description: '' },
      { name: 'لوازم خانگی', description: '' },
      { name: 'موبایل و لوازم جانبی', description: '' }
    ]);
  }
}

async function getProducts({ search = '', categoryId = null, onlyActive = true } = {}) {
  let list = await (onlyActive ? db.products.filter(p => p.isActive !== false).toArray() : db.products.toArray());
  if (search) {
    const q = search.trim().toLowerCase();
    list = list.filter(p =>
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.barcode && p.barcode.includes(q)) ||
      (p.internalCode && p.internalCode.includes(q))
    );
  }
  if (categoryId) list = list.filter(p => p.categoryId === categoryId);
  return list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fa'));
}

async function getProductById(id) { return db.products.get(id); }
async function getProductByBarcode(barcode) {
  if (!barcode) return null;
  return db.products.where('barcode').equals(barcode).first();
}

async function saveProduct(product) {
  if (product.barcode) {
    const existing = await db.products.where('barcode').equals(product.barcode).first();
    if (existing && existing.id !== product.id) throw new Error('بارکد تکراری است');
  }
  const now = new Date().toISOString();
  if (product.id) {
    product.updatedAt = now;
    await db.products.put(product);
    return product.id;
  } else {
    product.createdAt = now;
    product.updatedAt = now;
    product.isActive = product.isActive !== false;
    product.stockQuantity = product.stockQuantity ?? 0;
    product.purchasePrice = product.purchasePrice ?? 0;
    product.sellingPrice = product.sellingPrice ?? 0;
    product.minimumStock = product.minimumStock ?? 0;
    if (!product.barcode) product.barcode = 'DK' + Date.now().toString().slice(-10);
    return db.products.add(product);
  }
}

async function deactivateProduct(id) {
  await db.products.update(id, { isActive: false, updatedAt: new Date().toISOString() });
}

async function getCustomers(search = '') {
  let list = await db.customers.toArray();
  if (search) {
    const q = search.trim().toLowerCase();
    list = list.filter(c =>
      (c.fullName && c.fullName.toLowerCase().includes(q)) ||
      (c.phone && c.phone.includes(q))
    );
  }
  return list.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || '', 'fa'));
}

async function saveCustomer(customer) {
  const now = new Date().toISOString();
  if (customer.id) {
    await db.customers.put(customer);
    return customer.id;
  } else {
    customer.createdAt = now;
    customer.balance = customer.balance ?? 0;
    return db.customers.add(customer);
  }
}

async function getCustomerById(id) { return db.customers.get(id); }

async function createSale({ items, customerId, discountAmount = 0, paidAmount = 0, paymentMethod = 'cash', notes = '' }) {
  if (!items || items.length === 0) throw new Error('سبد خرید خالی است');
  const settings = await db.settings.get(1);
  const invoiceNumber = settings.nextInvoiceNumber || 1001;
  let totalAmount = 0;
  const saleItemsData = [];
  for (const item of items) {
    const product = await db.products.get(item.productId);
    if (!product) throw new Error('کالا یافت نشد');
    if (!settings.allowNegativeStock && product.stockQuantity < item.quantity) {
      throw new Error(`موجودی «${product.name}» کافی نیست (موجود: ${product.stockQuantity})`);
    }
    const lineTotal = Math.round(item.quantity * item.unitPrice) - (item.discount || 0);
    totalAmount += lineTotal;
    saleItemsData.push({
      productId: product.id,
      productNameSnapshot: product.name,
      barcodeSnapshot: product.barcode || '',
      quantity: item.quantity,
      purchasePriceSnapshot: product.purchasePrice || 0,
      sellingPriceSnapshot: item.unitPrice,
      discountAmount: item.discount || 0,
      totalAmount: lineTotal
    });
  }
  const finalAmount = Math.max(0, totalAmount - (discountAmount || 0));
  const remainingAmount = Math.max(0, finalAmount - paidAmount);
  const paymentStatus = remainingAmount === 0 ? 'paid' : (paidAmount > 0 ? 'partial' : 'unpaid');
  return await db.transaction('rw', db.sales, db.saleItems, db.products, db.customers, db.cashTransactions, db.settings, async () => {
    const saleId = await db.sales.add({
      invoiceNumber, customerId: customerId || null, totalAmount,
      discountAmount: discountAmount || 0, finalAmount, paidAmount, remainingAmount,
      paymentStatus, paymentMethod, notes, createdAt: new Date().toISOString()
    });
    for (const si of saleItemsData) {
      si.saleId = saleId;
      await db.saleItems.add(si);
      const prod = await db.products.get(si.productId);
      await db.products.update(si.productId, {
        stockQuantity: (prod.stockQuantity || 0) - si.quantity,
        updatedAt: new Date().toISOString()
      });
    }
    if (customerId && remainingAmount > 0) {
      const cust = await db.customers.get(customerId);
      if (cust) await db.customers.update(customerId, { balance: (cust.balance || 0) + remainingAmount });
    }
    if (paidAmount > 0 && (paymentMethod === 'cash' || paymentMethod === 'mixed')) {
      await db.cashTransactions.add({
        amount: paidAmount, type: 'in',
        description: `فروش فاکتور ${invoiceNumber}`,
        relatedType: 'sale', relatedId: saleId, createdAt: new Date().toISOString()
      });
    }
    await db.settings.update(1, { nextInvoiceNumber: invoiceNumber + 1 });
    return { saleId, invoiceNumber, finalAmount, remainingAmount };
  });
}

async function getSales({ fromDate, toDate, limit = 50 } = {}) {
  let list = await db.sales.orderBy('createdAt').reverse().limit(limit).toArray();
  if (fromDate) list = list.filter(s => s.createdAt >= fromDate);
  if (toDate) list = list.filter(s => s.createdAt <= toDate);
  return list;
}

async function getSaleWithItems(saleId) {
  const sale = await db.sales.get(saleId);
  if (!sale) return null;
  const items = await db.saleItems.where('saleId').equals(saleId).toArray();
  return { ...sale, items };
}

async function addExpense({ title, amount, category = 'سایر', description = '' }) {
  return db.transaction('rw', db.expenses, db.cashTransactions, async () => {
    const id = await db.expenses.add({ title, amount, category, description, createdAt: new Date().toISOString() });
    await db.cashTransactions.add({
      amount, type: 'out', description: `هزینه: ${title}`,
      relatedType: 'expense', relatedId: id, createdAt: new Date().toISOString()
    });
    return id;
  });
}

async function getExpenses(limit = 50) {
  return db.expenses.orderBy('createdAt').reverse().limit(limit).toArray();
}

async function getDashboardStats() {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayIso = todayStart.toISOString();
  const allSales = await db.sales.toArray();
  const todaySales = allSales.filter(s => s.createdAt >= todayIso);
  const todaySalesTotal = todaySales.reduce((sum, s) => sum + (s.finalAmount || 0), 0);
  let todayGrossProfit = 0;
  for (const sale of todaySales) {
    const items = await db.saleItems.where('saleId').equals(sale.id).toArray();
    for (const item of items) {
      todayGrossProfit += (item.totalAmount || 0) - ((item.purchasePriceSnapshot || 0) * item.quantity);
    }
  }
  const allExpenses = await db.expenses.toArray();
  const todayExpenses = allExpenses.filter(e => e.createdAt >= todayIso).reduce((sum, e) => sum + (e.amount || 0), 0);
  const customers = await db.customers.toArray();
  const totalReceivables = customers.reduce((sum, c) => sum + Math.max(0, c.balance || 0), 0);
  const products = await db.products.filter(p => p.isActive !== false).toArray();
  const lowStock = products.filter(p => (p.stockQuantity || 0) <= (p.minimumStock || 0));
  const cashTx = await db.cashTransactions.toArray();
  const cashBalance = cashTx.reduce((sum, t) => sum + (t.type === 'in' ? t.amount : -t.amount), 0);
  return {
    todaySalesTotal, todaySalesCount: todaySales.length, todayGrossProfit, todayExpenses,
    totalReceivables, productCount: products.length, lowStockCount: lowStock.length,
    lowStockProducts: lowStock.slice(0, 5), cashBalance, recentSales: todaySales.slice(0, 5)
  };
}

async function getSettings() { return db.settings.get(1); }
async function saveSettings(data) { await db.settings.update(1, data); }

async function exportBackup() {
  const data = {
    version: 1, exportedAt: new Date().toISOString(),
    products: await db.products.toArray(), categories: await db.categories.toArray(),
    customers: await db.customers.toArray(), sales: await db.sales.toArray(),
    saleItems: await db.saleItems.toArray(), expenses: await db.expenses.toArray(),
    cashTransactions: await db.cashTransactions.toArray(), settings: await db.settings.toArray()
  };
  return JSON.stringify(data, null, 2);
}

async function importBackup(jsonString) {
  const data = JSON.parse(jsonString);
  if (!data.version || !data.products) throw new Error('فایل پشتیبان نامعتبر است');
  await db.transaction('rw', db.products, db.categories, db.customers, db.sales, db.saleItems, db.expenses, db.cashTransactions, db.settings, async () => {
    await Promise.all([db.products.clear(), db.categories.clear(), db.customers.clear(), db.sales.clear(), db.saleItems.clear(), db.expenses.clear(), db.cashTransactions.clear(), db.settings.clear()]);
    if (data.products?.length) await db.products.bulkAdd(data.products);
    if (data.categories?.length) await db.categories.bulkAdd(data.categories);
    if (data.customers?.length) await db.customers.bulkAdd(data.customers);
    if (data.sales?.length) await db.sales.bulkAdd(data.sales);
    if (data.saleItems?.length) await db.saleItems.bulkAdd(data.saleItems);
    if (data.expenses?.length) await db.expenses.bulkAdd(data.expenses);
    if (data.cashTransactions?.length) await db.cashTransactions.bulkAdd(data.cashTransactions);
    if (data.settings?.length) await db.settings.bulkAdd(data.settings);
  });
}

initDB().catch(console.error);
