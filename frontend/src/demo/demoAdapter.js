import { buildDemoCredentials, markDemoSessionActive, getCachedBackendStatus, isEnvDemoForced } from './demoConfig';
import { getDemoDb, saveDemoDb, nextId } from './demoStorage';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(raw) {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return raw;
}

function parseRequestUrl(config) {
  const rawUrl = config.url || '';
  const withoutOrigin = rawUrl.replace(/^https?:\/\/[^/]+/i, '');
  const [pathPart, queryPart] = withoutOrigin.split('?');
  let normalizedPath = pathPart || '/';
  if (normalizedPath.startsWith('/api/v1')) {
    normalizedPath = normalizedPath.slice('/api/v1'.length);
  }
  if (!normalizedPath.startsWith('/')) {
    normalizedPath = `/${normalizedPath}`;
  }
  if (normalizedPath.length > 1 && normalizedPath.endsWith('/')) {
    normalizedPath = normalizedPath.slice(0, -1);
  }

  const params = new URLSearchParams(queryPart || '');
  if (config.params && typeof config.params === 'object') {
    Object.entries(config.params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    });
  }

  return { path: normalizedPath, params };
}

function ok(config, payload, status = 200) {
  return {
    data: { success: true, data: payload },
    status,
    statusText: 'OK',
    headers: { 'content-type': 'application/json', 'x-stockpilot-mode': 'sandbox' },
    config
  };
}

function fail(config, message, status = 400) {
  const err = new Error(message);
  err.config = config;
  err.response = {
    status,
    statusText: status === 404 ? 'Not Found' : 'Error',
    headers: { 'content-type': 'application/json' },
    data: { success: false, message }
  };
  throw err;
}

function getStockRecord(db, productId, warehouseId) {
  return db.stocks.find(
    (s) => Number(s.product_id) === Number(productId) && Number(s.warehouse_id) === Number(warehouseId)
  );
}

function adjustWarehouseStock(db, productId, warehouseId, delta, movementMeta = {}) {
  const prod = db.products.find((p) => Number(p.id) === Number(productId));
  const wh = db.warehouses.find((w) => Number(w.id) === Number(warehouseId)) || db.warehouses[0];
  if (!prod || !wh) return null;

  let rec = getStockRecord(db, prod.id, wh.id);
  if (!rec) {
    rec = {
      id: nextId(db.stocks),
      product_id: prod.id,
      product_code: prod.product_code,
      product_name: prod.name,
      warehouse_id: wh.id,
      warehouse_name: wh.name,
      current_stock: 0,
      reserved_stock: 0,
      available_stock: 0,
      minimum_stock: prod.minimum_stock || 5,
      maximum_stock: prod.maximum_stock || 500,
      unit_cost: prod.purchase_price || 0,
      cost_price: prod.purchase_price || 0,
      price: prod.selling_price || 0,
      unit: prod.unit || 'PCS',
      updated_at: new Date().toISOString()
    };
    db.stocks.unshift(rec);
  }

  const prevStock = Number(rec.current_stock) || 0;
  const nextStock = Math.max(0, prevStock + Number(delta));
  rec.current_stock = nextStock;
  rec.available_stock = Math.max(0, nextStock - (Number(rec.reserved_stock) || 0));
  rec.updated_at = new Date().toISOString();

  db.movements.unshift({
    id: nextId(db.movements),
    product_id: prod.id,
    product_code: prod.product_code,
    product_name: prod.name,
    warehouse_id: wh.id,
    warehouse_name: wh.name,
    movement_type: movementMeta.movementType || (delta >= 0 ? 'ADJUSTMENT' : 'SALE'),
    quantity: Number(delta),
    previous_stock: prevStock,
    new_stock: nextStock,
    reference_no: movementMeta.referenceNo || `REF-${Date.now().toString().slice(-6)}`,
    notes: movementMeta.notes || 'Sandbox inventory update',
    created_by: movementMeta.createdBy || 'Karthik Subramanian',
    created_at: new Date().toISOString()
  });

  if (nextStock <= (Number(prod.minimum_stock) || 5) && delta < 0) {
    db.notifications.unshift({
      id: nextId(db.notifications),
      title: `Low Stock Alert: ${prod.name}`,
      message: `${nextStock} units remaining at ${wh.name} (minimum threshold: ${prod.minimum_stock || 5}).`,
      type: 'LOW_STOCK',
      category: 'STOCK',
      severity: 'WARNING',
      is_read: false,
      action_url: '/inventory',
      created_at: new Date().toISOString()
    });
  }

  return rec;
}

function buildReportDashboard(db) {
  const totalRevenue = db.sales.reduce((sum, s) => sum + (Number(s.grand_total) || 0), 0);
  const totalExpenses = db.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalCogs = db.sales.reduce((sum, s) => {
    const lineCost = (s.items || []).reduce(
      (ls, it) => ls + (Number(it.cost_price) || Number(it.unit_price) * 0.65) * (Number(it.quantity) || 0),
      0
    );
    return sum + lineCost;
  }, 0);
  const grossProfit = Math.round(totalRevenue - totalCogs);
  const netProfit = Math.round(grossProfit - totalExpenses);
  return {
    kpis: {
      totalRevenue: Math.round(totalRevenue),
      totalExpenses: Math.round(totalExpenses),
      grossProfit,
      netProfit,
      salesCount: db.sales.length,
      productsCount: db.products.length,
      lowStockCount: db.stocks.filter((s) => Number(s.current_stock) <= Number(s.minimum_stock || 5)).length
    }
  };
}

function buildCopilotReply(db, rawMessage) {
  const msg = String(rawMessage || '').toLowerCase();
  const totalRevenue = db.sales.reduce((sum, s) => sum + (Number(s.grand_total) || 0), 0);
  const totalExpenses = db.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const lowItems = db.stocks.filter((s) => Number(s.current_stock) <= Number(s.minimum_stock || 5));

  if (msg.includes('low') || msg.includes('stock') || msg.includes('alert') || msg.includes('reorder')) {
    if (lowItems.length === 0) {
      return 'All SKUs across your warehouses are currently above their minimum stock thresholds.';
    }
    const rows = lowItems.slice(0, 6).map(
      (s) => `| ${s.product_name} | ${s.warehouse_name} | ${s.current_stock} | ${s.minimum_stock} |`
    );
    return [
      `Currently **${lowItems.length} stock entries** are at or below minimum threshold:`,
      '',
      '| Product | Branch | Current | Min |',
      '|---|---|---|---|',
      ...rows,
      '',
      'Consider approving pending purchase order **PO-2026-016** or dispatching a transfer from Coimbatore Central Hub.'
    ].join('\n');
  }

  if (msg.includes('profit') || msg.includes('health') || msg.includes('expense') || msg.includes('finance')) {
    const cogs = db.sales.reduce((sum, s) => sum + (s.items || []).reduce((ls, i) => ls + (Number(i.cost_price) || 0) * (Number(i.quantity) || 0), 0), 0);
    const gross = Math.round(totalRevenue - cogs);
    const net = Math.round(gross - totalExpenses);
    return [
      'Financial summary from current sandbox records:',
      '',
      `- **Total Sales Revenue**: Rs. ${Math.round(totalRevenue).toLocaleString('en-IN')} (${db.sales.length} invoices)`,
      `- **Estimated COGS**: Rs. ${Math.round(cogs).toLocaleString('en-IN')}`,
      `- **Gross Profit**: Rs. ${gross.toLocaleString('en-IN')}`,
      `- **Operational Expenses**: Rs. ${Math.round(totalExpenses).toLocaleString('en-IN')} (${db.expenses.length} entries)`,
      `- **Net Position**: Rs. ${net.toLocaleString('en-IN')}`
    ].join('\n');
  }

  if (msg.includes('sale') || msg.includes('revenue') || msg.includes('top') || msg.includes('best')) {
    const tally = {};
    db.sales.forEach((s) => {
      (s.items || []).forEach((it) => {
        const key = it.product_name;
        tally[key] = (tally[key] || 0) + (Number(it.quantity) || 0);
      });
    });
    const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const rows = sorted.map(([name, qty]) => `| ${name} | ${qty} units |`);
    return [
      `Recorded **${db.sales.length} sales invoices** totalling **Rs. ${Math.round(totalRevenue).toLocaleString('en-IN')}**.`,
      '',
      '| Product | Units Sold |',
      '|---|---|',
      ...rows
    ].join('\n');
  }

  if (msg.includes('warehouse') || msg.includes('branch') || msg.includes('transfer')) {
    const lines = db.warehouses.map((w) => {
      const units = db.stocks
        .filter((s) => Number(s.warehouse_id) === Number(w.id))
        .reduce((sum, s) => sum + (Number(s.current_stock) || 0), 0);
      return `- **${w.name}** (${w.code}): ${units.toLocaleString('en-IN')} units`;
    });
    const openTransfers = db.transfers.filter((t) => t.status === 'PENDING' || t.status === 'IN_TRANSIT').length;
    return [
      `Active branches: **${db.warehouses.length}** (${openTransfers} open transfers):`,
      '',
      ...lines
    ].join('\n');
  }

  return [
    `Sandbox Snapshot for **${db.settings.companyName}**:`,
    `- **Products**: ${db.products.length} SKUs across ${db.warehouses.length} branches`,
    `- **Sales Invoices**: ${db.sales.length} (Rs. ${Math.round(totalRevenue).toLocaleString('en-IN')})`,
    `- **Low Stock Entries**: ${lowItems.length}`,
    '',
    'Ask about *low stock alerts*, *top selling products*, *branch stock*, or *financial health*.'
  ].join('\n');
}

function decorateProductStock(db, product) {
  const totalStock = db.stocks
    .filter((s) => Number(s.product_id) === Number(product.id))
    .reduce((sum, s) => sum + Math.max(0, Number(s.current_stock) - Number(s.reserved_stock || 0)), 0);
  return {
    ...product,
    availableStock: totalStock,
    current_stock: totalStock,
    total_stock: totalStock
  };
}

function buildNotificationsPayload(db, params) {
  const limit = parseInt(params.get('limit') || '50', 10) || 50;
  const list = db.notifications.slice(0, limit);
  const unreadCount = db.notifications.filter((n) => !n.is_read).length;
  const counts = {
    all: db.notifications.length,
    unread: unreadCount,
    requests: db.notifications.filter((n) => n.category === 'REQUESTS').length,
    stock: db.notifications.filter((n) => n.category === 'STOCK').length,
    transactions: db.notifications.filter((n) => n.category === 'TRANSACTIONS').length
  };
  return { notifications: list, unreadCount, counts };
}

function getTicketStats(db) {
  return {
    total: db.tickets.length,
    open: db.tickets.filter((t) => t.status === 'OPEN').length,
    inProgress: db.tickets.filter((t) => t.status === 'IN_PROGRESS').length,
    resolved: db.tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length
  };
}

export async function demoAdapter(config) {
  const method = String(config.method || 'get').toUpperCase();
  const { path, params } = parseRequestUrl(config);
  const body = parseBody(config.data);

  // Brief simulated latency so loading states behave naturally
  await sleep(60 + Math.floor(Math.random() * 60));

  const db = getDemoDb();
  let match;

  // --- AUTH ---
  if (method === 'POST' && path === '/auth/login') {
    const email = String(body.email || '').toLowerCase();
    const isAdminLogin = email.includes('superadmin') || email.includes('admin@stockpilot');
    const role = isAdminLogin ? 'SUPER_ADMIN' : (email.includes('priya') || email.includes('manager') ? 'MANAGER' : (email.includes('arun') || email.includes('cashier') || email.includes('staff') ? 'STAFF' : 'ADMIN'));
    const reason = isEnvDemoForced() || getCachedBackendStatus() === 'offline' ? 'offline' : 'manual';
    markDemoSessionActive(reason);
    const creds = buildDemoCredentials(role, db.settings);
    return ok(config, { user: creds.user, tokens: creds.tokens });
  }

  if (method === 'POST' && path === '/auth/dev-login') {
    markDemoSessionActive(isEnvDemoForced() || getCachedBackendStatus() === 'offline' ? 'offline' : 'manual');
    const creds = buildDemoCredentials('ADMIN', db.settings);
    const devUser = { ...creds.user, roleName: 'DEVELOPER', role: 'DEVELOPER', name: 'Santhosh Kumar', email: body.email || 'santhosh@stockpilot.demo' };
    return ok(config, { user: devUser, tokens: creds.tokens });
  }

  if (method === 'POST' && (path === '/auth/register' || path === '/auth/complete-profile')) {
    markDemoSessionActive(isEnvDemoForced() || getCachedBackendStatus() === 'offline' ? 'offline' : 'manual');
    if (body.companyName) {
      db.settings.companyName = body.companyName;
      db.settings.company_name = body.companyName;
      saveDemoDb(db);
    }
    const creds = buildDemoCredentials('ADMIN', db.settings);
    return ok(config, { user: creds.user, tokens: creds.tokens });
  }

  if (method === 'POST' && path === '/auth/refresh') {
    const creds = buildDemoCredentials('ADMIN', db.settings);
    return ok(config, { accessToken: creds.tokens.accessToken, refreshToken: creds.tokens.refreshToken });
  }

  // --- TENANTS / SETTINGS / STORE CONFIG ---
  if (method === 'GET' && path === '/tenants/settings') {
    return ok(config, db.settings);
  }
  if (method === 'PUT' && path === '/tenants/settings') {
    db.settings = {
      ...db.settings,
      ...body,
      company_name: body.companyName || db.settings.company_name,
      company_code: body.companyCode || db.settings.company_code,
      tax_number: body.taxNumber ?? db.settings.tax_number,
      invoice_footer: body.invoiceFooter ?? db.settings.invoice_footer
    };
    saveDemoDb(db);
    return ok(config, db.settings);
  }
  if (method === 'POST' && path === '/tenants/subscription/upgrade') {
    const nextPlan = String(body.plan || body.planId || 'PRO').toUpperCase();
    db.settings.plan = nextPlan;
    saveDemoDb(db);
    return ok(config, { plan: nextPlan, message: `Sandbox plan switched to ${nextPlan}` });
  }
  if (method === 'GET' && path === '/tenants/store-config') {
    return ok(config, db.storeConfig);
  }
  if (method === 'PUT' && path === '/tenants/store-config') {
    db.storeConfig = { ...db.storeConfig, ...body };
    saveDemoDb(db);
    return ok(config, db.storeConfig);
  }

  // --- TENANT SUPPORT TICKETS ---
  if (method === 'GET' && path === '/tenants/tickets') {
    return ok(config, db.tickets);
  }
  if (method === 'POST' && path === '/tenants/tickets') {
    const id = nextId(db.tickets);
    const ticket = {
      id,
      ticket_id: `TKT-2026-${100 + id}`,
      subject: body.subject || 'New Support Request',
      category: body.category || 'GENERAL',
      priority: body.priority || 'MEDIUM',
      status: 'OPEN',
      tenant_id: 1,
      company_name: db.settings.companyName,
      assigned_to: '',
      created_by: 'Karthik Subramanian',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      messages: body.description
        ? [{ id: 1, sender: 'Karthik Subramanian', role: 'TENANT', message: body.description, created_at: new Date().toISOString() }]
        : []
    };
    db.tickets.unshift(ticket);
    saveDemoDb(db);
    return ok(config, ticket, 201);
  }
  if ((match = path.match(/^\/tenants\/tickets\/([^/]+)\/messages$/)) && method === 'POST') {
    const key = decodeURIComponent(match[1]);
    const t = db.tickets.find((tk) => String(tk.id) === key || tk.ticket_id === key);
    if (!t) fail(config, 'Ticket not found', 404);
    const msg = { id: nextId(t.messages), sender: body.sender || 'Karthik Subramanian', role: 'TENANT', message: body.message || body.content || '', created_at: new Date().toISOString() };
    t.messages = [...(t.messages || []), msg];
    t.updated_at = new Date().toISOString();
    saveDemoDb(db);
    return ok(config, t);
  }
  if ((match = path.match(/^\/tenants\/tickets\/([^/]+)$/)) && method === 'GET') {
    const key = decodeURIComponent(match[1]);
    const t = db.tickets.find((tk) => String(tk.id) === key || tk.ticket_id === key);
    if (!t) fail(config, 'Ticket not found', 404);
    return ok(config, t);
  }
  if ((match = path.match(/^\/tenants\/tickets\/([^/]+)$/)) && method === 'DELETE') {
    const key = decodeURIComponent(match[1]);
    db.tickets = db.tickets.filter((tk) => String(tk.id) !== key && tk.ticket_id !== key);
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  // --- PRODUCTS / CATEGORIES / BRANDS ---
  if (method === 'GET' && (match = path.match(/^\/products\/public\/store\/([^/]+)$/))) {
    const code = decodeURIComponent(match[1]).toUpperCase();
    return ok(config, {
      tenant: {
        id: 1,
        companyName: db.settings.companyName,
        companyCode: code || db.settings.companyCode,
        phone: db.settings.phone,
        email: db.settings.email,
        address: db.settings.address
      },
      storeConfig: db.storeConfig,
      categories: db.categories,
      products: db.products.map((p) => decorateProductStock(db, p))
    });
  }
  if (method === 'GET' && path === '/products/next-code') {
    const nextNum = db.products.reduce((max, p) => {
      const m = String(p.product_code || '').match(/(\d+)$/);
      return Math.max(max, m ? parseInt(m[1], 10) : 0);
    }, 0) + 1;
    const prefix = String(db.settings.companyCode || 'KAV').slice(0, 3).toUpperCase();
    return ok(config, { nextCode: `${prefix}-${String(nextNum).padStart(4, '0')}` });
  }
  if (method === 'GET' && path === '/products') {
    let list = [...db.products];
    const search = (params.get('search') || '').toLowerCase();
    const catId = params.get('categoryId');
    const brandId = params.get('brandId');
    const limit = parseInt(params.get('limit') || '500', 10) || 500;
    if (search) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          String(p.product_code || '').toLowerCase().includes(search) ||
          String(p.barcode || '').toLowerCase().includes(search)
      );
    }
    if (catId) list = list.filter((p) => String(p.category_id) === String(catId));
    if (brandId) list = list.filter((p) => String(p.brand_id) === String(brandId));
    return ok(config, list.slice(0, limit).map((p) => decorateProductStock(db, p)));
  }
  if (method === 'POST' && path === '/products') {
    const id = nextId(db.products);
    const cat = db.categories.find((c) => Number(c.id) === Number(body.categoryId));
    const brand = db.brands.find((b) => Number(b.id) === Number(body.brandId));
    const newProd = {
      id,
      product_code: body.productCode || `KAV-${String(id).padStart(4, '0')}`,
      barcode: body.barcode || `8901234${String(id).padStart(6, '0')}`,
      name: body.name || 'Untitled Product',
      description: body.description || '',
      category_id: cat?.id || null,
      category_name: cat?.name || 'General',
      category: cat || null,
      brand_id: brand?.id || null,
      brand_name: brand?.name || 'Generic',
      brand: brand || null,
      unit: body.unit || 'PCS',
      purchase_price: Number(body.purchasePrice) || 0,
      selling_price: Number(body.sellingPrice) || 0,
      tax_rate: Number(body.taxRate) || 18,
      minimum_stock: Number(body.minimumStock) || 5,
      maximum_stock: Number(body.maximumStock) || 500,
      status: 'ACTIVE',
      image_url: body.imageUrl || ''
    };
    db.products.unshift(newProd);
    if (Number(body.initialStock) > 0) {
      adjustWarehouseStock(db, id, body.warehouseId || 1, Number(body.initialStock), {
        movementType: 'OPENING_STOCK',
        referenceNo: `INIT-${id}`,
        notes: 'Initial stock on product creation'
      });
    }
    saveDemoDb(db);
    return ok(config, decorateProductStock(db, newProd), 201);
  }
  if ((match = path.match(/^\/products\/(\d+)$/)) && method === 'PUT') {
    const id = Number(match[1]);
    const idx = db.products.findIndex((p) => Number(p.id) === id);
    if (idx === -1) fail(config, 'Product not found', 404);
    const cat = body.categoryId ? db.categories.find((c) => Number(c.id) === Number(body.categoryId)) : db.products[idx].category;
    const brand = body.brandId ? db.brands.find((b) => Number(b.id) === Number(body.brandId)) : db.products[idx].brand;
    db.products[idx] = {
      ...db.products[idx],
      product_code: body.productCode ?? db.products[idx].product_code,
      name: body.name ?? db.products[idx].name,
      description: body.description ?? db.products[idx].description,
      category_id: cat?.id ?? db.products[idx].category_id,
      category_name: cat?.name ?? db.products[idx].category_name,
      category: cat || db.products[idx].category,
      brand_id: brand?.id ?? db.products[idx].brand_id,
      brand_name: brand?.name ?? db.products[idx].brand_name,
      brand: brand || db.products[idx].brand,
      unit: body.unit ?? db.products[idx].unit,
      purchase_price: body.purchasePrice !== undefined ? Number(body.purchasePrice) : db.products[idx].purchase_price,
      selling_price: body.sellingPrice !== undefined ? Number(body.sellingPrice) : db.products[idx].selling_price,
      tax_rate: body.taxRate !== undefined ? Number(body.taxRate) : db.products[idx].tax_rate,
      minimum_stock: body.minimumStock !== undefined ? Number(body.minimumStock) : db.products[idx].minimum_stock,
      maximum_stock: body.maximumStock !== undefined ? Number(body.maximumStock) : db.products[idx].maximum_stock,
      image_url: body.imageUrl ?? db.products[idx].image_url
    };
    saveDemoDb(db);
    return ok(config, decorateProductStock(db, db.products[idx]));
  }
  if ((match = path.match(/^\/products\/(\d+)$/)) && method === 'DELETE') {
    const id = Number(match[1]);
    db.products = db.products.filter((p) => Number(p.id) !== id);
    db.stocks = db.stocks.filter((s) => Number(s.product_id) !== id);
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  if (method === 'GET' && path === '/categories') return ok(config, db.categories);
  if (method === 'POST' && path === '/categories') {
    const cat = { id: nextId(db.categories), name: body.name, description: body.description || '' };
    db.categories.push(cat);
    saveDemoDb(db);
    return ok(config, cat, 201);
  }
  if ((match = path.match(/^\/categories\/(\d+)$/)) && method === 'DELETE') {
    db.categories = db.categories.filter((c) => Number(c.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  if (method === 'GET' && path === '/brands') return ok(config, db.brands);
  if (method === 'POST' && path === '/brands') {
    const brand = { id: nextId(db.brands), name: body.name };
    db.brands.push(brand);
    saveDemoDb(db);
    return ok(config, brand, 201);
  }
  if ((match = path.match(/^\/brands\/(\d+)$/)) && method === 'DELETE') {
    db.brands = db.brands.filter((b) => Number(b.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  // --- INVENTORY ---
  if (method === 'GET' && path === '/inventory/movements') {
    let list = [...db.movements];
    const whId = params.get('warehouseId');
    const movType = params.get('movementType');
    if (whId) list = list.filter((m) => String(m.warehouse_id) === String(whId));
    if (movType) list = list.filter((m) => String(m.movement_type).toUpperCase() === movType.toUpperCase());
    return ok(config, list);
  }
  if (method === 'GET' && path === '/inventory/audit-logs') {
    const limit = parseInt(params.get('limit') || '200', 10) || 200;
    return ok(config, { logs: db.movements.slice(0, limit) });
  }
  if (method === 'GET' && path === '/inventory') {
    let list = [...db.stocks];
    const whId = params.get('warehouseId');
    const lowOnly = params.get('lowStockOnly') === 'true';
    const search = (params.get('search') || '').toLowerCase();
    const limit = parseInt(params.get('limit') || '1000', 10) || 1000;
    if (whId) list = list.filter((s) => String(s.warehouse_id) === String(whId));
    if (lowOnly) list = list.filter((s) => Number(s.current_stock) <= Number(s.minimum_stock || 5));
    if (search) {
      list = list.filter(
        (s) =>
          String(s.product_name || '').toLowerCase().includes(search) ||
          String(s.product_code || '').toLowerCase().includes(search)
      );
    }
    return ok(config, list.slice(0, limit));
  }
  if (method === 'POST' && path === '/inventory/init') {
    const rec = adjustWarehouseStock(db, body.productId, body.warehouseId, Number(body.quantity || body.initialStock) || 0, {
      movementType: 'OPENING_STOCK',
      referenceNo: `INIT-${Date.now().toString().slice(-4)}`,
      notes: body.notes || 'Initialized warehouse stock'
    });
    saveDemoDb(db);
    return ok(config, rec, 201);
  }
  if (method === 'POST' && path === '/inventory/adjust') {
    const qty = Math.abs(Number(body.quantity) || 0);
    const type = String(body.adjustmentType || body.movementType || 'ADJUSTMENT').toUpperCase();
    const isSubtract = type === 'DAMAGE' || type === 'LOSS' || type === 'SUBTRACT' || type === 'REMOVE' || body.direction === 'OUT';
    const delta = isSubtract ? -qty : qty;
    const rec = adjustWarehouseStock(db, body.productId, body.warehouseId, delta, {
      movementType: type,
      referenceNo: `ADJ-${Date.now().toString().slice(-4)}`,
      notes: body.reason || body.notes || 'Manual stock adjustment'
    });
    saveDemoDb(db);
    return ok(config, rec);
  }
  if ((match = path.match(/^\/inventory\/movements\/(\d+)$/)) && method === 'DELETE') {
    db.movements = db.movements.filter((m) => Number(m.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }
  if ((match = path.match(/^\/inventory\/(\d+)$/)) && method === 'DELETE') {
    db.stocks = db.stocks.filter((s) => Number(s.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  // --- WAREHOUSES & TRANSFERS ---
  if (method === 'GET' && path === '/warehouses') return ok(config, db.warehouses);
  if (method === 'POST' && path === '/warehouses') {
    const id = nextId(db.warehouses);
    const wh = {
      id,
      name: body.name || `Branch ${id}`,
      code: body.code || `BR-${id}`,
      address: body.address || '',
      city: body.city || '',
      state: body.state || 'Tamil Nadu',
      phone: body.phone || '',
      email: body.email || '',
      manager_name: body.managerName || body.manager_name || 'Assigned Admin',
      capacity: Number(body.capacity) || 5000,
      is_default: db.warehouses.length === 0,
      status: body.status || 'ACTIVE',
      created_at: new Date().toISOString()
    };
    db.warehouses.push(wh);
    saveDemoDb(db);
    return ok(config, wh, 201);
  }
  if ((match = path.match(/^\/warehouses\/(\d+)$/)) && method === 'PUT') {
    const id = Number(match[1]);
    const idx = db.warehouses.findIndex((w) => Number(w.id) === id);
    if (idx === -1) fail(config, 'Warehouse not found', 404);
    db.warehouses[idx] = { ...db.warehouses[idx], ...body };
    saveDemoDb(db);
    return ok(config, db.warehouses[idx]);
  }
  if ((match = path.match(/^\/warehouses\/(\d+)$/)) && method === 'DELETE') {
    const id = Number(match[1]);
    db.warehouses = db.warehouses.filter((w) => Number(w.id) !== id);
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  if (method === 'GET' && path === '/transfers') return ok(config, db.transfers);
  if (method === 'POST' && path === '/transfers') {
    const id = nextId(db.transfers);
    const fromWh = db.warehouses.find((w) => Number(w.id) === Number(body.fromWarehouseId));
    const toWh = db.warehouses.find((w) => Number(w.id) === Number(body.toWarehouseId));
    const rawItems = Array.isArray(body.items) && body.items.length > 0
      ? body.items
      : [{ productId: body.productId, quantity: body.quantity }];
    const items = rawItems.map((it) => {
      const p = db.products.find((pr) => Number(pr.id) === Number(it.productId || it.product_id));
      return {
        product_id: p?.id || it.productId,
        product_code: p?.product_code || '',
        product_name: p?.name || 'Item',
        quantity: Number(it.quantity) || 1,
        received_quantity: 0
      };
    });
    const trf = {
      id,
      transfer_number: `TRF-2026-${String(10 + id).padStart(3, '0')}`,
      from_warehouse_id: fromWh?.id || Number(body.fromWarehouseId),
      from_warehouse_name: fromWh?.name || 'Source Branch',
      to_warehouse_id: toWh?.id || Number(body.toWarehouseId),
      to_warehouse_name: toWh?.name || 'Destination Branch',
      status: 'PENDING',
      requested_by: 'Karthik Subramanian',
      approved_by: null,
      notes: body.notes || '',
      created_at: new Date().toISOString(),
      items
    };
    db.transfers.unshift(trf);
    saveDemoDb(db);
    return ok(config, trf, 201);
  }
  if ((match = path.match(/^\/transfers\/(\d+)\/(approve|dispatch|receive|reject)$/)) && method === 'PATCH') {
    const id = Number(match[1]);
    const action = match[2];
    const trf = db.transfers.find((t) => Number(t.id) === id);
    if (!trf) fail(config, 'Transfer not found', 404);

    if (action === 'approve') {
      trf.status = 'APPROVED';
      trf.approved_by = 'Karthik Subramanian';
    } else if (action === 'dispatch') {
      trf.status = 'IN_TRANSIT';
      trf.carrier_name = body.carrierName || body.carrier_name || 'Internal Fleet';
      trf.tracking_number = body.trackingNumber || body.tracking_number || `TRK-${id}`;
      (trf.items || []).forEach((it) => {
        adjustWarehouseStock(db, it.product_id, trf.from_warehouse_id, -Number(it.quantity || 0), {
          movementType: 'TRANSFER_OUT',
          referenceNo: trf.transfer_number,
          notes: `Dispatched to ${trf.to_warehouse_name}`
        });
      });
    } else if (action === 'receive') {
      trf.status = 'COMPLETED';
      trf.received_at = new Date().toISOString();
      (trf.items || []).forEach((it) => {
        it.received_quantity = Number(it.quantity || 0);
        adjustWarehouseStock(db, it.product_id, trf.to_warehouse_id, Number(it.quantity || 0), {
          movementType: 'TRANSFER_IN',
          referenceNo: trf.transfer_number,
          notes: `Received from ${trf.from_warehouse_name}`
        });
      });
    } else if (action === 'reject') {
      trf.status = 'REJECTED';
    }
    saveDemoDb(db);
    return ok(config, trf);
  }
  if ((match = path.match(/^\/transfers\/(\d+)$/)) && method === 'DELETE') {
    db.transfers = db.transfers.filter((t) => Number(t.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  // --- SUPPLIERS, PURCHASES, PURCHASE RETURNS ---
  if (method === 'GET' && path === '/suppliers') return ok(config, db.suppliers);
  if (method === 'POST' && path === '/suppliers') {
    const sup = { id: nextId(db.suppliers), status: 'ACTIVE', ...body };
    db.suppliers.unshift(sup);
    saveDemoDb(db);
    return ok(config, sup, 201);
  }
  if ((match = path.match(/^\/suppliers\/(\d+)$/)) && method === 'DELETE') {
    db.suppliers = db.suppliers.filter((s) => Number(s.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  if (method === 'GET' && path === '/purchases') return ok(config, db.purchases);
  if ((match = path.match(/^\/purchases\/(\d+)$/)) && method === 'GET') {
    const po = db.purchases.find((p) => Number(p.id) === Number(match[1]));
    if (!po) fail(config, 'Purchase order not found', 404);
    return ok(config, po);
  }
  if (method === 'POST' && path === '/purchases') {
    const id = nextId(db.purchases);
    const sup = db.suppliers.find((s) => Number(s.id) === Number(body.supplierId));
    const wh = db.warehouses.find((w) => Number(w.id) === Number(body.warehouseId)) || db.warehouses[0];
    const items = (body.items || []).map((it, li) => {
      const p = db.products.find((pr) => Number(pr.id) === Number(it.productId));
      const qty = Number(it.quantity) || 1;
      const unitCost = Number(it.unitCost ?? p?.purchase_price) || 0;
      const taxRate = Number(it.taxRate ?? p?.tax_rate) || 0;
      return {
        id: li + 1,
        product_id: p?.id || it.productId,
        product_code: p?.product_code || '',
        product_name: p?.name || it.productName || 'Item',
        quantity: qty,
        unit_cost: unitCost,
        tax_rate: taxRate,
        total_cost: Math.round(qty * unitCost * (1 + taxRate / 100))
      };
    });
    const totalAmount = items.reduce((s, i) => s + i.total_cost, 0);
    const po = {
      id,
      po_number: `PO-2026-${String(16 + id).padStart(3, '0')}`,
      supplier_id: sup?.id || body.supplierId,
      supplier_name: sup?.name || 'Supplier',
      warehouse_id: wh?.id || 1,
      warehouse_name: wh?.name || 'Main Hub',
      status: 'PENDING',
      payment_status: 'UNPAID',
      total_amount: totalAmount,
      paid_amount: 0,
      order_date: new Date().toISOString(),
      created_at: new Date().toISOString(),
      notes: body.notes || '',
      items,
      payments: []
    };
    db.purchases.unshift(po);
    saveDemoDb(db);
    return ok(config, po, 201);
  }
  if ((match = path.match(/^\/purchases\/(\d+)\/approve$/)) && method === 'PATCH') {
    const po = db.purchases.find((p) => Number(p.id) === Number(match[1]));
    if (!po) fail(config, 'Purchase order not found', 404);
    if (po.status !== 'APPROVED') {
      po.status = 'APPROVED';
      (po.items || []).forEach((it) => {
        adjustWarehouseStock(db, it.product_id, po.warehouse_id, Number(it.quantity || 0), {
          movementType: 'PURCHASE',
          referenceNo: po.po_number,
          notes: `Received PO from ${po.supplier_name}`
        });
      });
    }
    saveDemoDb(db);
    return ok(config, po);
  }
  if ((match = path.match(/^\/purchases\/(\d+)\/payments$/)) && method === 'POST') {
    const po = db.purchases.find((p) => Number(p.id) === Number(match[1]));
    if (!po) fail(config, 'Purchase order not found', 404);
    const amt = Number(body.amount) || 0;
    po.payments = [
      ...(po.payments || []),
      { id: nextId(po.payments || []), amount: amt, payment_method: body.paymentMethod || 'BANK_TRANSFER', reference: body.reference || `PAY-${Date.now().toString().slice(-5)}`, paid_at: new Date().toISOString() }
    ];
    po.paid_amount = Math.min(Number(po.total_amount) || 0, (Number(po.paid_amount) || 0) + amt);
    po.payment_status = po.paid_amount >= po.total_amount ? 'PAID' : 'PARTIAL';
    saveDemoDb(db);
    return ok(config, po);
  }
  if ((match = path.match(/^\/purchases\/(\d+)$/)) && method === 'DELETE') {
    db.purchases = db.purchases.filter((p) => Number(p.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  if (method === 'GET' && path === '/purchase-returns') return ok(config, db.purchaseReturns);
  if (method === 'POST' && path === '/purchase-returns') {
    const id = nextId(db.purchaseReturns);
    const ret = { id, return_number: `PR-2026-${String(3 + id).padStart(3, '0')}`, status: 'PENDING', created_at: new Date().toISOString(), ...body };
    db.purchaseReturns.unshift(ret);
    saveDemoDb(db);
    return ok(config, ret, 201);
  }
  if ((match = path.match(/^\/purchase-returns\/(\d+)\/(approve|reject)$/)) && method === 'PATCH') {
    const ret = db.purchaseReturns.find((r) => Number(r.id) === Number(match[1]));
    if (!ret) fail(config, 'Purchase return not found', 404);
    ret.status = match[2] === 'approve' ? 'APPROVED' : 'REJECTED';
    saveDemoDb(db);
    return ok(config, ret);
  }
  if ((match = path.match(/^\/purchase-returns\/(\d+)$/)) && method === 'DELETE') {
    db.purchaseReturns = db.purchaseReturns.filter((r) => Number(r.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  // --- CUSTOMERS, SALES, SALES RETURNS, PUBLIC STORE ---
  if (method === 'GET' && path === '/customers') return ok(config, db.customers);
  if (method === 'POST' && path === '/customers') {
    const cust = { id: nextId(db.customers), total_spent: 0, orders_count: 0, ...body };
    db.customers.unshift(cust);
    saveDemoDb(db);
    return ok(config, cust, 201);
  }
  if ((match = path.match(/^\/customers\/(\d+)$/)) && method === 'DELETE') {
    db.customers = db.customers.filter((c) => Number(c.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  if (method === 'GET' && (match = path.match(/^\/sales\/public\/invoice\/([^/]+)$/))) {
    const invNo = decodeURIComponent(match[1]);
    const sale = db.sales.find((s) => s.invoice_number === invNo || String(s.id) === invNo);
    if (!sale) fail(config, `Invoice "${invNo}" not found in sandbox records.`, 404);
    return ok(config, { ...sale, company_name: db.settings.companyName, company_gstin: db.settings.taxNumber });
  }

  if (method === 'POST' && path === '/sales/public/customer/register') {
    const customer = { id: nextId(db.storeCustomers), ...body };
    db.storeCustomers.push(customer);
    saveDemoDb(db);
    return ok(config, { customer, token: `demo-store-cust-${customer.id}` }, 201);
  }
  if (method === 'POST' && path === '/sales/public/customer/login') {
    const phone = String(body.phone || '');
    const customer = db.storeCustomers.find((c) => c.phone === phone) || db.customers.find((c) => c.phone === phone) || {
      id: 99,
      name: 'Guest Shopper',
      phone: phone || '9842212345',
      email: 'shopper@example.com'
    };
    return ok(config, { customer, token: `demo-store-cust-${customer.id}` });
  }
  if (method === 'PUT' && path === '/sales/public/customer/profile') {
    return ok(config, { customer: body });
  }
  if (method === 'GET' && path === '/sales/public/customer/orders') {
    const phone = params.get('phone') || '';
    const orders = db.sales.filter((s) => !phone || String(s.customer_phone).includes(phone));
    return ok(config, orders);
  }
  if (method === 'GET' && (match = path.match(/^\/sales\/public\/order\/track\/([^/]+)$/))) {
    const code = decodeURIComponent(match[1]);
    const order = db.sales.find((s) => s.invoice_number === code || s.tracking_number === code);
    if (!order) fail(config, 'Order not found', 404);
    return ok(config, order);
  }
  if (method === 'POST' && (path === '/sales' || path === '/sales/public/order')) {
    const id = nextId(db.sales);
    const invNo = `INV-2026-${1025 + id}`;
    const wh = db.warehouses.find((w) => Number(w.id) === Number(body.warehouseId)) || db.warehouses[0];
    let subtotal = 0;
    let taxAmount = 0;
    const items = (body.items || []).map((it, li) => {
      const p = db.products.find((pr) => Number(pr.id) === Number(it.productId || it.id));
      const qty = Number(it.quantity || it.qty) || 1;
      const unitPrice = Number(it.unitPrice ?? p?.selling_price) || 0;
      const taxRate = Number(it.taxRate ?? p?.tax_rate) || 0;
      const lineSub = unitPrice * qty;
      const lineTax = Math.round(lineSub * (taxRate / 100));
      subtotal += lineSub;
      taxAmount += lineTax;
      if (p) {
        adjustWarehouseStock(db, p.id, wh?.id || 1, -qty, {
          movementType: 'SALE',
          referenceNo: invNo,
          notes: path.includes('public') ? 'Online storefront order' : 'POS billing terminal'
        });
      }
      return {
        id: li + 1,
        product_id: p?.id || it.productId,
        product_code: p?.product_code || it.productCode || '',
        product_name: p?.name || it.productName || 'Item',
        quantity: qty,
        unit_price: unitPrice,
        cost_price: Number(it.costPrice ?? p?.purchase_price) || 0,
        tax_rate: taxRate,
        tax_amount: lineTax,
        discount_amount: Number(it.discountAmount) || 0,
        total_price: lineSub
      };
    });
    const discountAmount = Number(body.discountAmount) || 0;
    const grandTotal = Math.max(0, subtotal + taxAmount - discountAmount);
    const paidAmount = body.paidAmount !== undefined ? Number(body.paidAmount) : grandTotal;
    const sale = {
      id,
      invoice_number: invNo,
      customer_id: body.customerId || null,
      customer_name: body.customerName || body.customer?.name || 'Walk-in Customer',
      customer_phone: body.customerPhone || body.customer?.phone || '',
      customer_email: body.customerEmail || body.customer?.email || '',
      warehouse_id: wh?.id || 1,
      warehouse_name: wh?.name || 'Coimbatore Central Hub',
      company_name: db.settings.companyName,
      company_gstin: db.settings.taxNumber,
      subtotal,
      total_amount: grandTotal,
      discount_amount: discountAmount,
      tax_amount: taxAmount,
      grand_total: grandTotal,
      paid_amount: Math.min(paidAmount, grandTotal),
      payment_method: body.paymentMethod || 'UPI',
      payment_status: paidAmount >= grandTotal ? 'PAID' : 'PARTIAL',
      order_source: path.includes('public') ? 'STOREFRONT' : 'POS',
      order_status: path.includes('public') ? 'PLACED' : 'DELIVERED',
      courier_name: '',
      tracking_number: '',
      transaction_id: body.transactionId || null,
      sale_date: new Date().toISOString(),
      created_at: new Date().toISOString(),
      items
    };
    db.sales.unshift(sale);
    saveDemoDb(db);
    return ok(config, sale, 201);
  }
  if (method === 'GET' && path === '/sales') {
    const limit = parseInt(params.get('limit') || '2000', 10) || 2000;
    return ok(config, db.sales.slice(0, limit));
  }
  if ((match = path.match(/^\/sales\/(\d+)\/pay$/)) && method === 'POST') {
    const sale = db.sales.find((s) => Number(s.id) === Number(match[1]));
    if (!sale) fail(config, 'Sale not found', 404);
    sale.paid_amount = Math.min(Number(sale.grand_total), (Number(sale.paid_amount) || 0) + (Number(body.amount) || 0));
    sale.payment_status = sale.paid_amount >= sale.grand_total ? 'PAID' : 'PARTIAL';
    saveDemoDb(db);
    return ok(config, sale);
  }
  if ((match = path.match(/^\/sales\/(\d+)\/order-status$/)) && method === 'PATCH') {
    const sale = db.sales.find((s) => Number(s.id) === Number(match[1]));
    if (!sale) fail(config, 'Order not found', 404);
    sale.order_status = body.orderStatus || sale.order_status;
    sale.courier_name = body.courierName ?? sale.courier_name;
    sale.tracking_number = body.trackingNumber ?? sale.tracking_number;
    sale.customer_email = body.customerEmail || sale.customer_email;
    saveDemoDb(db);
    return ok(config, sale);
  }
  if ((match = path.match(/^\/sales\/(\d+)$/)) && method === 'DELETE') {
    db.sales = db.sales.filter((s) => Number(s.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  if (method === 'GET' && path === '/sales-returns') return ok(config, db.salesReturns);
  if (method === 'POST' && path === '/sales-returns') {
    const id = nextId(db.salesReturns);
    const ret = { id, return_number: `SR-2026-${String(4 + id).padStart(3, '0')}`, status: 'COMPLETED', created_at: new Date().toISOString(), ...body };
    db.salesReturns.unshift(ret);
    saveDemoDb(db);
    return ok(config, ret, 201);
  }
  if ((match = path.match(/^\/sales-returns\/(\d+)$/)) && method === 'DELETE') {
    db.salesReturns = db.salesReturns.filter((r) => Number(r.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  // --- FINANCE / REPORTS ---
  if (method === 'GET' && path === '/expenses') return ok(config, db.expenses);
  if (method === 'POST' && path === '/expenses') {
    const id = nextId(db.expenses);
    const exp = {
      id,
      expense_number: `EXP-2026-${String(46 + id).padStart(3, '0')}`,
      title: body.title,
      category: body.category || 'GENERAL',
      amount: Number(body.amount) || 0,
      payment_method: body.paymentMethod || 'BANK_TRANSFER',
      recipient: body.recipient || '',
      notes: body.notes || '',
      expense_date: new Date().toISOString(),
      created_at: new Date().toISOString()
    };
    db.expenses.unshift(exp);
    saveDemoDb(db);
    return ok(config, exp, 201);
  }
  if ((match = path.match(/^\/expenses\/(\d+)$/)) && method === 'DELETE') {
    db.expenses = db.expenses.filter((e) => Number(e.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }
  if (method === 'GET' && path === '/reports/dashboard') {
    return ok(config, buildReportDashboard(db));
  }

  // --- NOTIFICATIONS ---
  if (method === 'GET' && path === '/notifications') {
    return ok(config, buildNotificationsPayload(db, params));
  }
  if (method === 'PATCH' && path === '/notifications/read-all') {
    db.notifications.forEach((n) => { n.is_read = true; });
    saveDemoDb(db);
    return ok(config, { updated: true });
  }
  if ((match = path.match(/^\/notifications\/(\d+)\/read$/)) && method === 'PATCH') {
    const n = db.notifications.find((item) => Number(item.id) === Number(match[1]));
    if (n) n.is_read = true;
    saveDemoDb(db);
    return ok(config, n || { updated: true });
  }
  if (method === 'DELETE' && path === '/notifications/clear-read') {
    db.notifications = db.notifications.filter((n) => !n.is_read);
    saveDemoDb(db);
    return ok(config, { cleared: true });
  }
  if ((match = path.match(/^\/notifications\/(\d+)$/)) && method === 'DELETE') {
    db.notifications = db.notifications.filter((n) => Number(n.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }
  if (method === 'POST' && path === '/notifications/broadcast') {
    db.notifications.unshift({
      id: nextId(db.notifications),
      title: body.title || 'System Broadcast',
      message: body.message || '',
      type: 'BROADCAST',
      category: 'REQUESTS',
      severity: 'INFO',
      is_read: false,
      action_url: '/notifications',
      created_at: new Date().toISOString()
    });
    saveDemoDb(db);
    return ok(config, { sent: true }, 201);
  }

  // --- USERS ---
  if (method === 'GET' && path === '/users') return ok(config, db.users);
  if (method === 'POST' && path === '/users') {
    const id = nextId(db.users);
    const wh = db.warehouses.find((w) => Number(w.id) === Number(body.warehouseId));
    const u = {
      id,
      first_name: body.firstName || 'Team',
      last_name: body.lastName || 'Member',
      firstName: body.firstName || 'Team',
      lastName: body.lastName || 'Member',
      email: body.email,
      phone: body.phone || '',
      role_name: body.roleName || 'STAFF',
      roleName: body.roleName || 'STAFF',
      warehouse_id: wh?.id || null,
      warehouseId: wh?.id || null,
      warehouse_name: wh?.name || 'Global HQ',
      status: 'ACTIVE',
      created_at: new Date().toISOString()
    };
    db.users.push(u);
    saveDemoDb(db);
    return ok(config, u, 201);
  }
  if ((match = path.match(/^\/users\/(\d+)\/status$/)) && method === 'PATCH') {
    const u = db.users.find((item) => Number(item.id) === Number(match[1]));
    if (u) u.status = body.status || 'ACTIVE';
    saveDemoDb(db);
    return ok(config, u);
  }
  if ((match = path.match(/^\/users\/(\d+)$/)) && method === 'PUT') {
    const idx = db.users.findIndex((item) => Number(item.id) === Number(match[1]));
    if (idx !== -1) {
      db.users[idx] = { ...db.users[idx], ...body };
      saveDemoDb(db);
      return ok(config, db.users[idx]);
    }
    fail(config, 'User not found', 404);
  }
  if ((match = path.match(/^\/users\/(\d+)$/)) && method === 'DELETE') {
    db.users = db.users.filter((u) => Number(u.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  // --- SUPER ADMIN & DEVELOPER PORTALS ---
  if (method === 'GET' && path === '/admin/dashboard') {
    return ok(config, {
      totalTenants: db.adminTenants.length,
      activeTenants: db.adminTenants.filter((t) => t.status === 'ACTIVE').length,
      pendingRegistrations: db.pendingRegistrations.length,
      openTickets: db.tickets.filter((t) => t.status === 'OPEN').length,
      monthlyRevenue: 499 + 1499 + 3999,
      tenants: db.adminTenants
    });
  }
  if (method === 'GET' && path === '/admin/tenants') return ok(config, db.adminTenants);
  if (method === 'POST' && path === '/admin/tenants') {
    const t = { id: nextId(db.adminTenants), status: 'ACTIVE', plan: 'TRIAL', created_at: new Date().toISOString(), users_count: 1, warehouses_count: 1, ...body };
    db.adminTenants.unshift(t);
    saveDemoDb(db);
    return ok(config, t, 201);
  }
  if ((match = path.match(/^\/admin\/tenants\/(\d+)\/plan$/)) && method === 'PATCH') {
    const t = db.adminTenants.find((item) => Number(item.id) === Number(match[1]));
    if (t) t.plan = body.plan || t.plan;
    saveDemoDb(db);
    return ok(config, t);
  }
  if ((match = path.match(/^\/admin\/tenants\/(\d+)\/(suspend|activate|approve)$/)) && method === 'PATCH') {
    const t = db.adminTenants.find((item) => Number(item.id) === Number(match[1]));
    if (t) t.status = match[2] === 'suspend' ? 'SUSPENDED' : 'ACTIVE';
    saveDemoDb(db);
    return ok(config, t);
  }
  if ((match = path.match(/^\/admin\/tenants\/(\d+)$/)) && method === 'DELETE') {
    db.adminTenants = db.adminTenants.filter((t) => Number(t.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }
  if (method === 'GET' && path === '/admin/pending-registrations') return ok(config, db.pendingRegistrations);
  if ((match = path.match(/^\/admin\/pending-registrations\/([^/]+)$/)) && method === 'DELETE') {
    db.pendingRegistrations = db.pendingRegistrations.filter((r) => String(r.id) !== match[1]);
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }
  if (method === 'GET' && path === '/admin/audit-logs') return ok(config, db.auditLogs);
  if ((match = path.match(/^\/admin\/audit-logs\/(\d+)$/)) && method === 'DELETE') {
    db.auditLogs = db.auditLogs.filter((l) => Number(l.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }
  if (method === 'GET' && path === '/admin/team') return ok(config, db.teamMembers);
  if (method === 'POST' && path === '/admin/team') {
    const m = { id: nextId(db.teamMembers), status: 'ACTIVE', ...body };
    db.teamMembers.push(m);
    saveDemoDb(db);
    return ok(config, m, 201);
  }
  if ((match = path.match(/^\/admin\/team\/(\d+)$/)) && method === 'PUT') {
    const idx = db.teamMembers.findIndex((m) => Number(m.id) === Number(match[1]));
    if (idx !== -1) db.teamMembers[idx] = { ...db.teamMembers[idx], ...body };
    saveDemoDb(db);
    return ok(config, db.teamMembers[idx]);
  }
  if ((match = path.match(/^\/admin\/team\/(\d+)$/)) && method === 'DELETE') {
    db.teamMembers = db.teamMembers.filter((m) => Number(m.id) !== Number(match[1]));
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }
  if (method === 'GET' && path === '/admin/tickets/stats') return ok(config, getTicketStats(db));
  if (method === 'GET' && path === '/admin/tickets') return ok(config, db.tickets);
  if ((match = path.match(/^\/admin\/tickets\/([^/]+)\/status$/)) && method === 'PUT') {
    const key = decodeURIComponent(match[1]);
    const t = db.tickets.find((tk) => String(tk.id) === key || tk.ticket_id === key);
    if (!t) fail(config, 'Ticket not found', 404);
    Object.assign(t, body, { updated_at: new Date().toISOString() });
    saveDemoDb(db);
    return ok(config, t);
  }
  if ((match = path.match(/^\/admin\/tickets\/([^/]+)\/messages$/)) && method === 'POST') {
    const key = decodeURIComponent(match[1]);
    const t = db.tickets.find((tk) => String(tk.id) === key || tk.ticket_id === key);
    if (!t) fail(config, 'Ticket not found', 404);
    t.messages = [...(t.messages || []), { id: nextId(t.messages || []), sender: body.sender || 'Santhosh Kumar', role: 'DEVELOPER', message: body.message || body.content || '', created_at: new Date().toISOString() }];
    t.updated_at = new Date().toISOString();
    saveDemoDb(db);
    return ok(config, t);
  }
  if ((match = path.match(/^\/admin\/tickets\/([^/]+)$/)) && method === 'GET') {
    const key = decodeURIComponent(match[1]);
    const t = db.tickets.find((tk) => String(tk.id) === key || tk.ticket_id === key);
    if (!t) fail(config, 'Ticket not found', 404);
    return ok(config, t);
  }
  if ((match = path.match(/^\/admin\/tickets\/([^/]+)$/)) && method === 'DELETE') {
    const key = decodeURIComponent(match[1]);
    db.tickets = db.tickets.filter((tk) => String(tk.id) !== key && tk.ticket_id !== key);
    saveDemoDb(db);
    return ok(config, { deleted: true });
  }

  // --- AI ASSISTANT ---
  if (method === 'GET' && path.startsWith('/ai/')) {
    return ok(config, [
      { id: '1', label: 'Top Selling Items', prompt: 'What are my top selling products?', icon: 'TrendingUp' },
      { id: '2', label: 'Low Stock Alerts', prompt: 'Which products are low on stock right now?', icon: 'AlertTriangle' },
      { id: '3', label: 'Financial Summary', prompt: 'Give me a financial health check for this workspace.', icon: 'DollarSign' }
    ]);
  }
  if (method === 'POST' && (path === '/ai/chat' || path === '/ai/copilot')) {
    return ok(config, { reply: buildCopilotReply(db, body.message) });
  }

  // Fallback for any unhandled GET endpoint returns empty array cleanly
  if (method === 'GET') {
    return ok(config, []);
  }
  return ok(config, { ok: true });
}
