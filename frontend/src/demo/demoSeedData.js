// Realistic seed database for StockPilot Sandbox Mode.
// Dates are generated relative to the current date so charts and reports stay current.

function daysAgo(days, hour = 11, minute = 30) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function makeProductArt(label, accent, code) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="320" viewBox="0 0 400 320">
    <rect width="400" height="320" fill="#f8fafc"/>
    <rect x="28" y="28" width="344" height="264" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
    <rect x="52" y="54" width="76" height="24" rx="6" fill="${accent}15" stroke="${accent}40" stroke-width="1"/>
    <text x="90" y="70" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="700" fill="${accent}" text-anchor="middle">${code}</text>
    <rect x="130" y="106" width="140" height="104" rx="12" fill="#f1f5f9"/>
    <path d="M168 158l22 22 42-44" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>
    <text x="200" y="246" font-family="Inter,Arial,sans-serif" font-size="14" font-weight="700" fill="#334155" text-anchor="middle">${label}</text>
    <text x="200" y="268" font-family="Inter,Arial,sans-serif" font-size="11" fill="#94a3b8" text-anchor="middle">Kaveri Retail Catalog</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function createInitialDemoDb() {
  const tenantCreatedAt = daysAgo(195, 9, 15);

  const settings = {
    id: 1,
    companyName: 'Kaveri Retail Group',
    company_name: 'Kaveri Retail Group',
    companyCode: 'KAVERI',
    company_code: 'KAVERI',
    email: 'ops@kaveriretail.demo',
    phone: '+91 422 418 2900',
    address: '148 Avinashi Road, Peelamedu, Coimbatore, Tamil Nadu 641004',
    taxNumber: '33AABCK4821M1Z5',
    tax_number: '33AABCK4821M1Z5',
    invoiceFooter: 'Goods once sold will be exchanged within 7 days with original invoice. Thank you for shopping with Kaveri Retail Group.',
    invoice_footer: 'Goods once sold will be exchanged within 7 days with original invoice. Thank you for shopping with Kaveri Retail Group.',
    plan: 'PRO',
    status: 'ACTIVE',
    createdAt: tenantCreatedAt,
    created_at: tenantCreatedAt
  };

  const warehouses = [
    {
      id: 1,
      name: 'Coimbatore Central Hub',
      code: 'CBE-HQ',
      address: '148 Avinashi Road, Peelamedu',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      phone: '+91 422 418 2900',
      email: 'cbe.hub@kaveriretail.demo',
      manager_name: 'Karthik Subramanian',
      capacity: 15000,
      is_default: true,
      status: 'ACTIVE',
      created_at: tenantCreatedAt
    },
    {
      id: 2,
      name: 'Chennai T. Nagar Outlet',
      code: 'MAA-TN',
      address: '42 Usman Road, T. Nagar',
      city: 'Chennai',
      state: 'Tamil Nadu',
      phone: '+91 44 2814 5520',
      email: 'tnagar@kaveriretail.demo',
      manager_name: 'Priya Nair',
      capacity: 8500,
      is_default: false,
      status: 'ACTIVE',
      created_at: daysAgo(160)
    },
    {
      id: 3,
      name: 'Madurai KK Nagar Branch',
      code: 'IXM-KK',
      address: '19 Lake View Road, KK Nagar',
      city: 'Madurai',
      state: 'Tamil Nadu',
      phone: '+91 452 258 4110',
      email: 'madurai@kaveriretail.demo',
      manager_name: 'Senthil Kumar',
      capacity: 6000,
      is_default: false,
      status: 'ACTIVE',
      created_at: daysAgo(120)
    }
  ];

  const categories = [
    { id: 1, name: 'Apparel', description: 'Men and women everyday cotton wear' },
    { id: 2, name: 'Electronics', description: 'Personal audio, accessories, and power gear' },
    { id: 3, name: 'Grocery', description: 'Pantry staples, cold-pressed oils, and beverages' },
    { id: 4, name: 'Footwear', description: 'Casual shoes, sandals, and walking sneakers' },
    { id: 5, name: 'Home & Kitchen', description: 'Cookware, storage jars, and linens' }
  ];

  const brands = [
    { id: 1, name: 'CottonKing' },
    { id: 2, name: 'SoundMax' },
    { id: 3, name: 'Kaveri Fresh' },
    { id: 4, name: 'UrbanStep' },
    { id: 5, name: 'HomeCraft' }
  ];

  const products = [
    {
      id: 1, product_code: 'KAV-0001', barcode: '8901234000011', name: 'Combed Cotton Polo Shirt (Navy)',
      description: '220 GSM breathable pique cotton polo, pre-shrunk finish.',
      category_id: 1, category_name: 'Apparel', category: { id: 1, name: 'Apparel' },
      brand_id: 1, brand_name: 'CottonKing', brand: { id: 1, name: 'CottonKing' },
      unit: 'PCS', purchase_price: 460, selling_price: 899, tax_rate: 12,
      minimum_stock: 15, maximum_stock: 300, status: 'ACTIVE',
      image_url: makeProductArt('Cotton Polo Shirt', '#1e3a8a', 'APPAREL')
    },
    {
      id: 2, product_code: 'KAV-0002', barcode: '8901234000028', name: 'Linen Blend Formal Shirt (White)',
      description: 'Slim regular fit woven shirt suitable for humid weather.',
      category_id: 1, category_name: 'Apparel', category: { id: 1, name: 'Apparel' },
      brand_id: 1, brand_name: 'CottonKing', brand: { id: 1, name: 'CottonKing' },
      unit: 'PCS', purchase_price: 720, selling_price: 1399, tax_rate: 12,
      minimum_stock: 12, maximum_stock: 200, status: 'ACTIVE',
      image_url: makeProductArt('Linen Formal Shirt', '#475569', 'APPAREL')
    },
    {
      id: 3, product_code: 'KAV-0003', barcode: '8901234000035', name: 'SoundMax Wireless Earbuds ANC',
      description: '36-hour battery with charging case, dual mic ENC.',
      category_id: 2, category_name: 'Electronics', category: { id: 2, name: 'Electronics' },
      brand_id: 2, brand_name: 'SoundMax', brand: { id: 2, name: 'SoundMax' },
      unit: 'PCS', purchase_price: 1180, selling_price: 2199, tax_rate: 18,
      minimum_stock: 10, maximum_stock: 150, status: 'ACTIVE',
      image_url: makeProductArt('Wireless Earbuds', '#982A86', 'AUDIO')
    },
    {
      id: 4, product_code: 'KAV-0004', barcode: '8901234000042', name: '65W GaN Fast Wall Charger',
      description: 'Dual USB-C + USB-A compact charger for laptops and phones.',
      category_id: 2, category_name: 'Electronics', category: { id: 2, name: 'Electronics' },
      brand_id: 2, brand_name: 'SoundMax', brand: { id: 2, name: 'SoundMax' },
      unit: 'PCS', purchase_price: 890, selling_price: 1599, tax_rate: 18,
      minimum_stock: 12, maximum_stock: 120, status: 'ACTIVE',
      image_url: makeProductArt('65W GaN Charger', '#0f172a', 'POWER')
    },
    {
      id: 5, product_code: 'KAV-0005', barcode: '8901234000059', name: 'Cold-Pressed Groundnut Oil (1L)',
      description: 'Wood-pressed unrefined cooking oil from Erode farms.',
      category_id: 3, category_name: 'Grocery', category: { id: 3, name: 'Grocery' },
      brand_id: 3, brand_name: 'Kaveri Fresh', brand: { id: 3, name: 'Kaveri Fresh' },
      unit: 'LTR', purchase_price: 235, selling_price: 345, tax_rate: 5,
      minimum_stock: 25, maximum_stock: 400, status: 'ACTIVE',
      image_url: makeProductArt('Groundnut Oil 1L', '#b45309', 'GROCERY')
    },
    {
      id: 6, product_code: 'KAV-0006', barcode: '8901234000066', name: 'Nilgiri Filter Coffee Blend (500g)',
      description: '80:20 Arabica and chicory medium-dark roast.',
      category_id: 3, category_name: 'Grocery', category: { id: 3, name: 'Grocery' },
      brand_id: 3, brand_name: 'Kaveri Fresh', brand: { id: 3, name: 'Kaveri Fresh' },
      unit: 'PKT', purchase_price: 260, selling_price: 420, tax_rate: 5,
      minimum_stock: 20, maximum_stock: 300, status: 'ACTIVE',
      image_url: makeProductArt('Filter Coffee 500g', '#78350f', 'GROCERY')
    },
    {
      id: 7, product_code: 'KAV-0007', barcode: '8901234000073', name: 'UrbanStep Everyday Walking Shoes',
      description: 'Memory foam insole with breathable knit upper.',
      category_id: 4, category_name: 'Footwear', category: { id: 4, name: 'Footwear' },
      brand_id: 4, brand_name: 'UrbanStep', brand: { id: 4, name: 'UrbanStep' },
      unit: 'PAIR', purchase_price: 1050, selling_price: 1999, tax_rate: 12,
      minimum_stock: 10, maximum_stock: 140, status: 'ACTIVE',
      image_url: makeProductArt('Walking Shoes', '#334155', 'FOOTWEAR')
    },
    {
      id: 8, product_code: 'KAV-0008', barcode: '8901234000080', name: 'Leather Comfort Sandals (Tan)',
      description: 'Cushioned EVA footbed with stitched straps.',
      category_id: 4, category_name: 'Footwear', category: { id: 4, name: 'Footwear' },
      brand_id: 4, brand_name: 'UrbanStep', brand: { id: 4, name: 'UrbanStep' },
      unit: 'PAIR', purchase_price: 620, selling_price: 1149, tax_rate: 12,
      minimum_stock: 12, maximum_stock: 160, status: 'ACTIVE',
      image_url: makeProductArt('Leather Sandals', '#92400e', 'FOOTWEAR')
    },
    {
      id: 9, product_code: 'KAV-0009', barcode: '8901234000097', name: 'Tri-Ply Stainless Kadai (2.5L)',
      description: 'Induction compatible heavy base cookware with glass lid.',
      category_id: 5, category_name: 'Home & Kitchen', category: { id: 5, name: 'Home & Kitchen' },
      brand_id: 5, brand_name: 'HomeCraft', brand: { id: 5, name: 'HomeCraft' },
      unit: 'PCS', purchase_price: 980, selling_price: 1699, tax_rate: 12,
      minimum_stock: 8, maximum_stock: 100, status: 'ACTIVE',
      image_url: makeProductArt('Tri-Ply Kadai 2.5L', '#475569', 'KITCHEN')
    },
    {
      id: 10, product_code: 'KAV-0010', barcode: '8901234000103', name: 'Insulated Steel Water Bottle (1L)',
      description: 'Double-wall vacuum flask keeps water cold for 18 hours.',
      category_id: 5, category_name: 'Home & Kitchen', category: { id: 5, name: 'Home & Kitchen' },
      brand_id: 5, brand_name: 'HomeCraft', brand: { id: 5, name: 'HomeCraft' },
      unit: 'PCS', purchase_price: 390, selling_price: 699, tax_rate: 18,
      minimum_stock: 15, maximum_stock: 250, status: 'ACTIVE',
      image_url: makeProductArt('Steel Flask 1L', '#0f766e', 'KITCHEN')
    },
    {
      id: 11, product_code: 'KAV-0011', barcode: '8901234000110', name: 'Cotton Bedsheet Set (King, 300TC)',
      description: 'Includes 1 king bedsheet and 2 matching pillow covers.',
      category_id: 5, category_name: 'Home & Kitchen', category: { id: 5, name: 'Home & Kitchen' },
      brand_id: 5, brand_name: 'HomeCraft', brand: { id: 5, name: 'HomeCraft' },
      unit: 'SET', purchase_price: 840, selling_price: 1499, tax_rate: 5,
      minimum_stock: 10, maximum_stock: 120, status: 'ACTIVE',
      image_url: makeProductArt('King Bedsheet Set', '#982A86', 'HOME')
    },
    {
      id: 12, product_code: 'KAV-0012', barcode: '8901234000127', name: 'Raw Wildflower Honey (500g)',
      description: 'Unprocessed forest honey harvested from Western Ghats.',
      category_id: 3, category_name: 'Grocery', category: { id: 3, name: 'Grocery' },
      brand_id: 3, brand_name: 'Kaveri Fresh', brand: { id: 3, name: 'Kaveri Fresh' },
      unit: 'JAR', purchase_price: 270, selling_price: 460, tax_rate: 5,
      minimum_stock: 15, maximum_stock: 180, status: 'ACTIVE',
      image_url: makeProductArt('Wildflower Honey', '#ca8a04', 'GROCERY')
    },
    {
      id: 13, product_code: 'KAV-0013', barcode: '8901234000134', name: 'Chino Stretch Trousers (Khaki)',
      description: 'Tapered fit cotton-elastane trousers with reinforced seams.',
      category_id: 1, category_name: 'Apparel', category: { id: 1, name: 'Apparel' },
      brand_id: 1, brand_name: 'CottonKing', brand: { id: 1, name: 'CottonKing' },
      unit: 'PCS', purchase_price: 680, selling_price: 1299, tax_rate: 12,
      minimum_stock: 12, maximum_stock: 200, status: 'ACTIVE',
      image_url: makeProductArt('Chino Trousers', '#64748b', 'APPAREL')
    },
    {
      id: 14, product_code: 'KAV-0014', barcode: '8901234000141', name: 'Bluetooth Desk Speaker 10W',
      description: 'Compact wooden finish stereo speaker with AUX & TF slot.',
      category_id: 2, category_name: 'Electronics', category: { id: 2, name: 'Electronics' },
      brand_id: 2, brand_name: 'SoundMax', brand: { id: 2, name: 'SoundMax' },
      unit: 'PCS', purchase_price: 1090, selling_price: 1899, tax_rate: 18,
      minimum_stock: 8, maximum_stock: 90, status: 'ACTIVE',
      image_url: makeProductArt('Desk Speaker 10W', '#334155', 'AUDIO')
    }
  ];

  // Stock levels across 3 warehouses. Several items are intentionally below minimum_stock.
  const stockMatrix = [
    // [productId, wh1Qty, wh2Qty, wh3Qty]
    [1, 68, 42, 24],
    [2, 44, 18, 16],
    [3, 6, 4, 9],     // low stock in wh1 & wh2
    [4, 38, 22, 14],
    [5, 112, 64, 48],
    [6, 14, 32, 18],  // low stock in wh1
    [7, 29, 19, 8],   // low stock in wh3
    [8, 34, 21, 15],
    [9, 26, 11, 7],   // low stock in wh3
    [10, 82, 45, 31],
    [11, 31, 17, 12],
    [12, 54, 29, 22],
    [13, 47, 28, 19],
    [14, 5, 9, 6]     // low stock in wh1 & wh3
  ];

  const stocks = [];
  let stockId = 1;
  stockMatrix.forEach(([prodId, q1, q2, q3]) => {
    const prod = products.find((p) => p.id === prodId);
    [[1, q1], [2, q2], [3, q3]].forEach(([whId, qty]) => {
      const wh = warehouses.find((w) => w.id === whId);
      stocks.push({
        id: stockId++,
        product_id: prod.id,
        product_code: prod.product_code,
        product_name: prod.name,
        warehouse_id: wh.id,
        warehouse_name: wh.name,
        current_stock: qty,
        reserved_stock: qty > 15 ? 2 : 0,
        available_stock: Math.max(0, qty - (qty > 15 ? 2 : 0)),
        minimum_stock: prod.minimum_stock,
        maximum_stock: prod.maximum_stock,
        unit_cost: prod.purchase_price,
        cost_price: prod.purchase_price,
        price: prod.selling_price,
        unit: prod.unit,
        updated_at: daysAgo(1)
      });
    });
  });

  const movements = [
    {
      id: 1, product_id: 1, product_code: 'KAV-0001', product_name: 'Combed Cotton Polo Shirt (Navy)',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub', movement_type: 'PURCHASE',
      quantity: 80, previous_stock: 12, new_stock: 92, reference_no: 'PO-2026-014',
      notes: 'Received supplier consignment', created_by: 'Karthik Subramanian', created_at: daysAgo(18)
    },
    {
      id: 2, product_id: 3, product_code: 'KAV-0003', product_name: 'SoundMax Wireless Earbuds ANC',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub', movement_type: 'SALE',
      quantity: -4, previous_stock: 10, new_stock: 6, reference_no: 'INV-2026-1022',
      notes: 'POS checkout', created_by: 'Arun Prakash', created_at: daysAgo(2)
    },
    {
      id: 3, product_id: 5, product_code: 'KAV-0005', product_name: 'Cold-Pressed Groundnut Oil (1L)',
      warehouse_id: 2, warehouse_name: 'Chennai T. Nagar Outlet', movement_type: 'TRANSFER_IN',
      quantity: 30, previous_stock: 34, new_stock: 64, reference_no: 'TRF-2026-008',
      notes: 'Received from Coimbatore Central Hub', created_by: 'Priya Nair', created_at: daysAgo(6)
    },
    {
      id: 4, product_id: 5, product_code: 'KAV-0005', product_name: 'Cold-Pressed Groundnut Oil (1L)',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub', movement_type: 'TRANSFER_OUT',
      quantity: -30, previous_stock: 142, new_stock: 112, reference_no: 'TRF-2026-008',
      notes: 'Dispatched to Chennai T. Nagar Outlet', created_by: 'Karthik Subramanian', created_at: daysAgo(7)
    },
    {
      id: 5, product_id: 14, product_code: 'KAV-0014', product_name: 'Bluetooth Desk Speaker 10W',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub', movement_type: 'DAMAGE',
      quantity: -2, previous_stock: 7, new_stock: 5, reference_no: 'ADJ-2026-003',
      notes: 'Damaged outer casing during unloading', created_by: 'Karthik Subramanian', created_at: daysAgo(9)
    },
    {
      id: 6, product_id: 6, product_code: 'KAV-0006', product_name: 'Nilgiri Filter Coffee Blend (500g)',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub', movement_type: 'SALE',
      quantity: -8, previous_stock: 22, new_stock: 14, reference_no: 'INV-2026-1024',
      notes: 'Counter billing batch', created_by: 'Arun Prakash', created_at: daysAgo(1)
    },
    {
      id: 7, product_id: 10, product_code: 'KAV-0010', product_name: 'Insulated Steel Water Bottle (1L)',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub', movement_type: 'RETURN',
      quantity: 3, previous_stock: 79, new_stock: 82, reference_no: 'SR-2026-004',
      notes: 'Unopened customer return restocked', created_by: 'Arun Prakash', created_at: daysAgo(4)
    },
    {
      id: 8, product_id: 2, product_code: 'KAV-0002', product_name: 'Linen Blend Formal Shirt (White)',
      warehouse_id: 2, warehouse_name: 'Chennai T. Nagar Outlet', movement_type: 'ADJUSTMENT',
      quantity: 2, previous_stock: 16, new_stock: 18, reference_no: 'ADJ-2026-005',
      notes: 'Quarterly physical stock reconciliation', created_by: 'Priya Nair', created_at: daysAgo(5)
    }
  ];

  const suppliers = [
    {
      id: 1, name: 'Tirupur Knitwear Exports', contact_person: 'Muruganandam S',
      phone: '+91 98422 11045', email: 'dispatch@tirupurknits.example',
      address: '214 Dharapuram Road, Tirupur, TN', gst_number: '33AAACT4901B1Z2', status: 'ACTIVE'
    },
    {
      id: 2, name: 'Deccan Audio Distributors', contact_person: 'Raghavendra Rao',
      phone: '+91 98401 77210', email: 'orders@deccanaudio.example',
      address: '88 Mount Road, Guindy, Chennai, TN', gst_number: '33AABCD9012K1Z8', status: 'ACTIVE'
    },
    {
      id: 3, name: 'Kongu Agro Foods Pvt Ltd', contact_person: 'Lakshmi Narayanan',
      phone: '+91 94430 66219', email: 'billing@konguagro.example',
      address: '12 Perundurai Road, Erode, TN', gst_number: '33AAECK7731P1Z4', status: 'ACTIVE'
    }
  ];

  const purchases = [
    {
      id: 1, po_number: 'PO-2026-014', supplier_id: 1, supplier_name: 'Tirupur Knitwear Exports',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub', status: 'APPROVED',
      payment_status: 'PAID', total_amount: 55200, paid_amount: 55200, order_date: daysAgo(22),
      created_at: daysAgo(22), notes: 'Autumn restock batch',
      items: [
        { id: 1, product_id: 1, product_code: 'KAV-0001', product_name: 'Combed Cotton Polo Shirt (Navy)', quantity: 80, unit_cost: 460, tax_rate: 12, total_cost: 41216 },
        { id: 2, product_id: 2, product_code: 'KAV-0002', product_name: 'Linen Blend Formal Shirt (White)', quantity: 18, unit_cost: 720, tax_rate: 12, total_cost: 14515 }
      ],
      payments: [
        { id: 1, amount: 55200, payment_method: 'BANK_TRANSFER', reference: 'NEFT882190', paid_at: daysAgo(20) }
      ]
    },
    {
      id: 2, po_number: 'PO-2026-015', supplier_id: 3, supplier_name: 'Kongu Agro Foods Pvt Ltd',
      warehouse_id: 2, warehouse_name: 'Chennai T. Nagar Outlet', status: 'APPROVED',
      payment_status: 'PARTIAL', total_amount: 39600, paid_amount: 20000, order_date: daysAgo(12),
      created_at: daysAgo(12), notes: 'Monthly grocery refill',
      items: [
        { id: 3, product_id: 5, product_code: 'KAV-0005', product_name: 'Cold-Pressed Groundnut Oil (1L)', quantity: 100, unit_cost: 235, tax_rate: 5, total_cost: 24675 },
        { id: 4, product_id: 6, product_code: 'KAV-0006', product_name: 'Nilgiri Filter Coffee Blend (500g)', quantity: 50, unit_cost: 260, tax_rate: 5, total_cost: 13650 }
      ],
      payments: [
        { id: 2, amount: 20000, payment_method: 'UPI', reference: 'UPI44201893', paid_at: daysAgo(10) }
      ]
    },
    {
      id: 3, po_number: 'PO-2026-016', supplier_id: 2, supplier_name: 'Deccan Audio Distributors',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub', status: 'PENDING',
      payment_status: 'UNPAID', total_amount: 48498, paid_amount: 0, order_date: daysAgo(2),
      created_at: daysAgo(2), notes: 'Urgent replenishment for low stock earbuds & speakers',
      items: [
        { id: 5, product_id: 3, product_code: 'KAV-0003', product_name: 'SoundMax Wireless Earbuds ANC', quantity: 25, unit_cost: 1180, tax_rate: 18, total_cost: 34810 },
        { id: 6, product_id: 14, product_code: 'KAV-0014', product_name: 'Bluetooth Desk Speaker 10W', quantity: 10, unit_cost: 1090, tax_rate: 18, total_cost: 12862 }
      ],
      payments: []
    }
  ];

  const purchaseReturns = [
    {
      id: 1, return_number: 'PR-2026-003', purchase_id: 1, po_number: 'PO-2026-014',
      supplier_id: 1, supplier_name: 'Tirupur Knitwear Exports',
      warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub',
      status: 'PENDING', total_amount: 2300, reason: 'Stitching defect found in 5 pieces during QC',
      created_at: daysAgo(3),
      items: [
        { product_id: 1, product_name: 'Combed Cotton Polo Shirt (Navy)', quantity: 5, unit_cost: 460, total: 2300 }
      ]
    }
  ];

  const customers = [
    { id: 1, name: 'Anand Venkatesh', phone: '9842212345', email: 'anand.v@example.com', address: 'RS Puram, Coimbatore', total_spent: 18420, orders_count: 4 },
    { id: 2, name: 'Meenakshi Sundaram', phone: '9444098765', email: 'meenakshi.s@example.com', address: 'Adyar, Chennai', total_spent: 11890, orders_count: 3 },
    { id: 3, name: 'Praveen Raj', phone: '9789054321', email: 'praveen.r@example.com', address: 'Anna Nagar, Madurai', total_spent: 9640, orders_count: 2 },
    { id: 4, name: 'Divya Krishnan', phone: '9940133445', email: 'divya.k@example.com', address: 'Velachery, Chennai', total_spent: 7250, orders_count: 2 }
  ];

  // Build 24 sales across the past 6 months (heavier in the last 30 days + 2 today)
  const saleTemplates = [
    { d: 0, wh: 1, cust: 1, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[3, 1], [6, 2]] },
    { d: 0, wh: 2, cust: 2, pay: 'CARD', src: 'POS', status: 'DELIVERED', lines: [[1, 2], [10, 1]] },
    { d: 1, wh: 1, cust: null, pay: 'CASH', src: 'POS', status: 'DELIVERED', lines: [[5, 3], [6, 1], [12, 2]] },
    { d: 2, wh: 1, cust: 3, pay: 'UPI', src: 'STOREFRONT', status: 'SHIPPED', lines: [[7, 1], [1, 1]], courier: 'DTDC', tracking: 'DT88492011IN' },
    { d: 3, wh: 2, cust: 4, pay: 'UPI', src: 'STOREFRONT', status: 'PACKED', lines: [[11, 1], [9, 1]] },
    { d: 4, wh: 3, cust: null, pay: 'CASH', src: 'POS', status: 'DELIVERED', lines: [[8, 2], [5, 2]] },
    { d: 6, wh: 1, cust: 1, pay: 'CARD', src: 'POS', status: 'DELIVERED', lines: [[2, 2], [13, 2]] },
    { d: 8, wh: 2, cust: 2, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[4, 1], [3, 1]] },
    { d: 10, wh: 1, cust: null, pay: 'CASH', src: 'POS', status: 'DELIVERED', lines: [[10, 3], [12, 2]] },
    { d: 13, wh: 3, cust: 3, pay: 'BANK_TRANSFER', src: 'POS', status: 'DELIVERED', lines: [[9, 2], [11, 1]] },
    { d: 17, wh: 1, cust: 1, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[14, 1], [4, 2]] },
    { d: 21, wh: 2, cust: 4, pay: 'CARD', src: 'POS', status: 'DELIVERED', lines: [[1, 3], [7, 1]] },
    { d: 26, wh: 1, cust: null, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[5, 4], [6, 3], [12, 2]] },
    { d: 35, wh: 1, cust: 1, pay: 'CARD', src: 'POS', status: 'DELIVERED', lines: [[2, 3], [13, 2], [1, 2]] },
    { d: 42, wh: 2, cust: 2, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[3, 2], [10, 2]] },
    { d: 52, wh: 3, cust: 3, pay: 'CASH', src: 'POS', status: 'DELIVERED', lines: [[7, 2], [8, 2]] },
    { d: 68, wh: 1, cust: null, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[9, 2], [11, 2], [5, 3]] },
    { d: 79, wh: 2, cust: 4, pay: 'CARD', src: 'POS', status: 'DELIVERED', lines: [[14, 2], [4, 1]] },
    { d: 98, wh: 1, cust: 1, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[1, 4], [2, 2], [13, 1]] },
    { d: 112, wh: 2, cust: 2, pay: 'CASH', src: 'POS', status: 'DELIVERED', lines: [[5, 6], [6, 4]] },
    { d: 128, wh: 3, cust: null, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[7, 2], [3, 1]] },
    { d: 141, wh: 1, cust: 3, pay: 'CARD', src: 'POS', status: 'DELIVERED', lines: [[9, 3], [10, 2]] },
    { d: 156, wh: 1, cust: 1, pay: 'UPI', src: 'POS', status: 'DELIVERED', lines: [[1, 3], [11, 2]] },
    { d: 165, wh: 2, cust: null, pay: 'CASH', src: 'POS', status: 'DELIVERED', lines: [[8, 3], [4, 2]] }
  ];

  const sales = saleTemplates.map((tpl, idx) => {
    const wh = warehouses.find((w) => w.id === tpl.wh);
    const cust = tpl.cust ? customers.find((c) => c.id === tpl.cust) : null;
    const invNo = `INV-2026-${1001 + (saleTemplates.length - idx)}`;
    const saleDate = daysAgo(tpl.d, 10 + (idx % 9), 15 + (idx * 7) % 40);

    let subtotal = 0;
    let taxAmount = 0;
    const items = tpl.lines.map(([prodId, qty], li) => {
      const p = products.find((pr) => pr.id === prodId);
      const lineSub = p.selling_price * qty;
      const lineTax = Math.round(lineSub * (p.tax_rate / 100));
      subtotal += lineSub;
      taxAmount += lineTax;
      return {
        id: idx * 10 + li + 1,
        product_id: p.id,
        product_code: p.product_code,
        product_name: p.name,
        quantity: qty,
        unit_price: p.selling_price,
        cost_price: p.purchase_price,
        tax_rate: p.tax_rate,
        tax_amount: lineTax,
        discount_amount: 0,
        total_price: lineSub
      };
    });

    const grandTotal = subtotal + taxAmount;
    return {
      id: idx + 1,
      invoice_number: invNo,
      customer_id: cust?.id || null,
      customer_name: cust?.name || 'Walk-in Customer',
      customer_phone: cust?.phone || '',
      customer_email: cust?.email || '',
      warehouse_id: wh.id,
      warehouse_name: wh.name,
      company_name: settings.companyName,
      company_gstin: settings.taxNumber,
      subtotal,
      total_amount: grandTotal,
      discount_amount: 0,
      tax_amount: taxAmount,
      grand_total: grandTotal,
      paid_amount: grandTotal,
      payment_method: tpl.pay,
      payment_status: 'PAID',
      order_source: tpl.src,
      order_status: tpl.status,
      courier_name: tpl.courier || '',
      tracking_number: tpl.tracking || '',
      transaction_id: tpl.pay === 'CASH' ? null : `${tpl.pay}${610290 + idx}`,
      sale_date: saleDate,
      created_at: saleDate,
      items
    };
  });

  const salesReturns = [
    {
      id: 1, return_number: 'SR-2026-004', sale_id: 9, invoice_number: 'INV-2026-1016',
      customer_name: 'Walk-in Customer', warehouse_id: 1, warehouse_name: 'Coimbatore Central Hub',
      total_amount: 2097, refund_method: 'CASH', reason: 'Size/colour preference exchange',
      status: 'COMPLETED', created_at: daysAgo(4),
      items: [
        { product_id: 10, product_name: 'Insulated Steel Water Bottle (1L)', quantity: 3, unit_price: 699, total: 2097 }
      ]
    }
  ];

  const transfers = [
    {
      id: 1, transfer_number: 'TRF-2026-008',
      from_warehouse_id: 1, from_warehouse_name: 'Coimbatore Central Hub',
      to_warehouse_id: 2, to_warehouse_name: 'Chennai T. Nagar Outlet',
      status: 'COMPLETED', requested_by: 'Priya Nair', approved_by: 'Karthik Subramanian',
      notes: 'Monthly grocery replenishment', created_at: daysAgo(7), received_at: daysAgo(6),
      items: [
        { product_id: 5, product_code: 'KAV-0005', product_name: 'Cold-Pressed Groundnut Oil (1L)', quantity: 30, received_quantity: 30 }
      ]
    },
    {
      id: 2, transfer_number: 'TRF-2026-009',
      from_warehouse_id: 1, from_warehouse_name: 'Coimbatore Central Hub',
      to_warehouse_id: 3, to_warehouse_name: 'Madurai KK Nagar Branch',
      status: 'IN_TRANSIT', requested_by: 'Senthil Kumar', approved_by: 'Karthik Subramanian',
      carrier_name: 'KPN Parcel Service', tracking_number: 'KPN992104',
      notes: 'Weekend footwear stock push', created_at: daysAgo(2),
      items: [
        { product_id: 7, product_code: 'KAV-0007', product_name: 'UrbanStep Everyday Walking Shoes', quantity: 10, received_quantity: 0 },
        { product_id: 9, product_code: 'KAV-0009', product_name: 'Tri-Ply Stainless Kadai (2.5L)', quantity: 6, received_quantity: 0 }
      ]
    },
    {
      id: 3, transfer_number: 'TRF-2026-010',
      from_warehouse_id: 1, from_warehouse_name: 'Coimbatore Central Hub',
      to_warehouse_id: 2, to_warehouse_name: 'Chennai T. Nagar Outlet',
      status: 'PENDING', requested_by: 'Priya Nair', approved_by: null,
      notes: 'Low stock request for apparel & flasks', created_at: daysAgo(1),
      items: [
        { product_id: 1, product_code: 'KAV-0001', product_name: 'Combed Cotton Polo Shirt (Navy)', quantity: 15, received_quantity: 0 },
        { product_id: 10, product_code: 'KAV-0010', product_name: 'Insulated Steel Water Bottle (1L)', quantity: 12, received_quantity: 0 }
      ]
    }
  ];

  const expenses = [
    { id: 1, expense_number: 'EXP-2026-041', title: 'Peelamedu Hub Monthly Rent', category: 'RENT', amount: 42000, payment_method: 'BANK_TRANSFER', recipient: 'Sri Lakshmi Properties', notes: 'Central warehouse lease', expense_date: daysAgo(15), created_at: daysAgo(15) },
    { id: 2, expense_number: 'EXP-2026-042', title: 'T. Nagar Retail Lease', category: 'RENT', amount: 35000, payment_method: 'BANK_TRANSFER', recipient: 'Meenakshi Estates', notes: 'Store rent', expense_date: daysAgo(14), created_at: daysAgo(14) },
    { id: 3, expense_number: 'EXP-2026-043', title: 'EB Power & Backup Diesel', category: 'UTILITIES', amount: 8450, payment_method: 'UPI', recipient: 'TANGEDCO', notes: 'All 3 branches combined', expense_date: daysAgo(10), created_at: daysAgo(10) },
    { id: 4, expense_number: 'EXP-2026-044', title: 'Inter-Branch Cargo Dispatch', category: 'LOGISTICS', amount: 5200, payment_method: 'UPI', recipient: 'KPN Parcel Service', notes: 'TRF-2026-008 & TRF-2026-009', expense_date: daysAgo(6), created_at: daysAgo(6) },
    { id: 5, expense_number: 'EXP-2026-045', title: 'Thermal Rolls & Carry Bags', category: 'PACKAGING', amount: 3150, payment_method: 'CASH', recipient: 'Vasanth Paper Mart', notes: 'POS billing consumables', expense_date: daysAgo(4), created_at: daysAgo(4) },
    { id: 6, expense_number: 'EXP-2026-046', title: 'Staff Salaries — Store Team', category: 'SALARIES', amount: 94000, payment_method: 'BANK_TRANSFER', recipient: 'Payroll Batch', notes: 'Monthly payroll cycle', expense_date: daysAgo(28), created_at: daysAgo(28) }
  ];

  const users = [
    {
      id: 101, first_name: 'Karthik', last_name: 'Subramanian', firstName: 'Karthik', lastName: 'Subramanian',
      email: 'karthik@kaveriretail.demo', phone: '9842200101', role_name: 'ADMIN', roleName: 'ADMIN',
      warehouse_id: null, warehouseId: null, warehouse_name: 'Global HQ', status: 'ACTIVE', created_at: tenantCreatedAt
    },
    {
      id: 102, first_name: 'Priya', last_name: 'Nair', firstName: 'Priya', lastName: 'Nair',
      email: 'priya.chennai@kaveriretail.demo', phone: '9840100102', role_name: 'MANAGER', roleName: 'MANAGER',
      warehouse_id: 2, warehouseId: 2, warehouse_name: 'Chennai T. Nagar Outlet', status: 'ACTIVE', created_at: daysAgo(155)
    },
    {
      id: 103, first_name: 'Arun', last_name: 'Prakash', firstName: 'Arun', lastName: 'Prakash',
      email: 'arun.pos@kaveriretail.demo', phone: '9789000103', role_name: 'STAFF', roleName: 'STAFF',
      warehouse_id: 1, warehouseId: 1, warehouse_name: 'Coimbatore Central Hub', status: 'ACTIVE', created_at: daysAgo(110)
    },
    {
      id: 104, first_name: 'Deepa', last_name: 'Menon', firstName: 'Deepa', lastName: 'Menon',
      email: 'deepa.accounts@kaveriretail.demo', phone: '9443000104', role_name: 'ACCOUNTANT', roleName: 'ACCOUNTANT',
      warehouse_id: null, warehouseId: null, warehouse_name: 'Global HQ', status: 'ACTIVE', created_at: daysAgo(95)
    }
  ];

  const notifications = [
    {
      id: 1, title: 'Low Stock Alert: SoundMax Earbuds',
      message: 'Only 6 units remaining at Coimbatore Central Hub (minimum threshold: 10).',
      type: 'LOW_STOCK', category: 'STOCK', severity: 'WARNING', is_read: false,
      action_url: '/inventory', created_at: daysAgo(0, 9, 10)
    },
    {
      id: 2, title: 'Purchase Order Pending Approval',
      message: 'PO-2026-016 (Deccan Audio Distributors, Rs. 48,498) is awaiting review.',
      type: 'PURCHASE_APPROVAL', category: 'REQUESTS', severity: 'INFO', is_read: false,
      action_url: '/purchases', created_at: daysAgo(1, 16, 40)
    },
    {
      id: 3, title: 'Stock Transfer Request TRF-2026-010',
      message: 'Chennai T. Nagar Outlet requested 15 Polos and 12 Steel Flasks.',
      type: 'TRANSFER_REQUEST', category: 'REQUESTS', severity: 'INFO', is_read: false,
      action_url: '/warehouses', created_at: daysAgo(1, 11, 20)
    },
    {
      id: 4, title: 'Low Stock Alert: Desk Speaker 10W',
      message: 'Coimbatore Central Hub stock dropped to 5 units after damaged write-off.',
      type: 'LOW_STOCK', category: 'STOCK', severity: 'WARNING', is_read: true,
      action_url: '/inventory', created_at: daysAgo(2, 14, 5)
    },
    {
      id: 5, title: 'Storefront Order Shipped',
      message: 'Order #INV-2026-1021 dispatched via DTDC (AWB: DT88492011IN).',
      type: 'SALE_COMPLETED', category: 'TRANSACTIONS', severity: 'SUCCESS', is_read: true,
      action_url: '/sales', created_at: daysAgo(2, 17, 30)
    }
  ];

  const storeConfig = {
    branding: {
      storeName: 'Kaveri Retail Store',
      tagline: 'Everyday apparel, kitchenware, and groceries delivered from our Tamil Nadu branches.',
      primaryColor: '#982A86',
      phone: '+91 422 418 2900',
      whatsapp: '919842200101',
      email: 'ops@kaveriretail.demo',
      address: '148 Avinashi Road, Peelamedu, Coimbatore'
    },
    announcement: {
      enabled: true,
      text: 'Free delivery within Tamil Nadu on orders above Rs. 1,499',
      bgColor: '#0f172a',
      textColor: '#ffffff'
    },
    navbar: {
      showSearch: true,
      showCustomerAuth: true,
      showCart: true,
      showWhatsApp: true,
      showPhone: true,
      navLinks: [
        { label: 'Shop All', href: '#catalog' },
        { label: 'Apparel', href: '#catalog' },
        { label: 'Track Order', href: '/store/KAVERI/track' }
      ]
    },
    sections: [
      {
        id: 'sec-hero',
        type: 'HERO_BANNER',
        enabled: true,
        data: {
          layout: 'SPLIT',
          headline: 'Quality Essentials From Our Stores To Your Door',
          subheadline: 'Browse live branch inventory across Coimbatore, Chennai, and Madurai.',
          ctaText: 'Browse Catalog',
          ctaLink: '#catalog'
        }
      },
      {
        id: 'sec-trust',
        type: 'TRUST_BADGES',
        enabled: true,
        data: {
          badges: [
            { title: 'GST Invoiced', subtitle: 'Official digital e-bills' },
            { title: 'Branch Fulfilled', subtitle: 'Ships from nearest warehouse' },
            { title: '7-Day Exchange', subtitle: 'Easy counter returns' }
          ]
        }
      },
      {
        id: 'sec-catalog',
        type: 'PRODUCT_GRID',
        enabled: true,
        data: {
          title: 'Featured Products',
          subtitle: 'Live prices and stock pulled directly from Kaveri Retail warehouses.'
        }
      }
    ],
    footer: {
      description: 'Multi-branch retail catalog powered by StockPilot.',
      socials: {},
      col1Links: [{ label: 'Track Order', href: '/store/KAVERI/track' }],
      col2Links: [{ label: 'Contact Support', href: '#contact' }],
      paymentBadges: { upi: true, cards: true, cod: true }
    }
  };

  const tickets = [
    {
      id: 1, ticket_id: 'TKT-2026-101', subject: 'Thermal printer margin alignment',
      category: 'POS_HARDWARE', priority: 'MEDIUM', status: 'IN_PROGRESS',
      tenant_id: 1, company_name: 'Kaveri Retail Group', assigned_to: 'Santhosh Kumar',
      created_by: 'Karthik Subramanian', created_at: daysAgo(3), updated_at: daysAgo(1),
      messages: [
        { id: 1, sender: 'Karthik Subramanian', role: 'TENANT', message: 'On 58mm rolls, the GSTIN footer wraps to two lines.', created_at: daysAgo(3) },
        { id: 2, sender: 'Santhosh Kumar', role: 'DEVELOPER', message: 'We reproduced this at 58mm width and are tightening the footer font padding.', created_at: daysAgo(1) }
      ]
    },
    {
      id: 2, ticket_id: 'TKT-2026-102', subject: 'Bulk CSV import template for variants',
      category: 'FEATURE_REQUEST', priority: 'LOW', status: 'OPEN',
      tenant_id: 1, company_name: 'Kaveri Retail Group', assigned_to: '',
      created_by: 'Priya Nair', created_at: daysAgo(1), updated_at: daysAgo(1),
      messages: [
        { id: 3, sender: 'Priya Nair', role: 'TENANT', message: 'Would like a sample CSV showing size/color columns for apparel SKUs.', created_at: daysAgo(1) }
      ]
    }
  ];

  const teamMembers = [
    { id: 1, name: 'Santhosh Kumar', email: 'santhosh@stockpilot.demo', role: 'Senior Backend Engineer', status: 'ACTIVE', specialty: 'Node.js & RabbitMQ' },
    { id: 2, name: 'Nivetha Balaji', email: 'nivetha@stockpilot.demo', role: 'Frontend Engineer', status: 'ACTIVE', specialty: 'React & POS UI' }
  ];

  const adminTenants = [
    { id: 1, company_name: 'Kaveri Retail Group', company_code: 'KAVERI', email: 'ops@kaveriretail.demo', phone: '+91 422 418 2900', plan: 'PRO', status: 'ACTIVE', created_at: tenantCreatedAt, users_count: 4, warehouses_count: 3 },
    { id: 2, company_name: 'Bharath Hardware Mart', company_code: 'BHARATH', email: 'admin@bharathmart.example', phone: '+91 80 4122 8900', plan: 'ENTERPRISE', status: 'ACTIVE', created_at: daysAgo(140), users_count: 14, warehouses_count: 6 },
    { id: 3, company_name: 'Marina Fresh Foods', company_code: 'MARINA', email: 'owner@marinafresh.example', phone: '+91 44 2499 1020', plan: 'STARTER', status: 'TRIAL', created_at: daysAgo(9), users_count: 3, warehouses_count: 2 }
  ];

  const auditLogs = [
    { id: 1, tenant_id: 1, company_name: 'Kaveri Retail Group', actor: 'Karthik Subramanian', action: 'TRANSFER_APPROVED', entity: 'TRF-2026-009', details: 'Approved dispatch to Madurai KK Nagar Branch', created_at: daysAgo(2) },
    { id: 2, tenant_id: 1, company_name: 'Kaveri Retail Group', actor: 'Arun Prakash', action: 'SALE_COMPLETED', entity: 'INV-2026-1024', details: 'Completed POS checkout via UPI', created_at: daysAgo(0, 10, 45) },
    { id: 3, tenant_id: 2, company_name: 'Bharath Hardware Mart', actor: 'System', action: 'PLAN_UPGRADED', entity: 'ENTERPRISE', details: 'Renewed annual Enterprise plan', created_at: daysAgo(5) }
  ];

  return {
    settings,
    storeConfig,
    warehouses,
    categories,
    brands,
    products,
    stocks,
    movements,
    suppliers,
    purchases,
    purchaseReturns,
    customers,
    sales,
    salesReturns,
    transfers,
    expenses,
    users,
    notifications,
    tickets,
    teamMembers,
    adminTenants,
    pendingRegistrations: [],
    auditLogs,
    storeCustomers: []
  };
}
