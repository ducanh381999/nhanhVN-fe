import { chromium } from '@playwright/test';
import { mkdirSync } from 'fs';

const OUT = 'C:/Users/BN/AppData/Local/Temp/claude/screenshots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

// EP-006 current user — shape: { id, username, role }
await page.route('**/api/v1/users/me', r => r.fulfill({ json: { id: 'u1', username: 'Admin NhanhVN', role: 'admin' } }));

// EP-012 depots
await page.route('**/api/v1/depots**', r => r.fulfill({ json: { items: [
  { id: "0193b8a4-0000-7000-8000-000000000002", code: "CAU_GIAY", name: "Cầu Giấy", type: "store" },
  { id: "0193b8a4-0000-7000-8000-000000000001", code: "TAY_SON", name: "Tây Sơn", type: "store" },
] }}));

// EP-009 categories
await page.route('**/api/v1/categories**', r => r.fulfill({ json: { items: [
  { id: 'cat-001', code: 'DUONG', name: 'Dưỡng da', parentId: null },
  { id: 'cat-002', code: 'LAM-SACH', name: 'Làm sạch', parentId: null },
  { id: 'cat-003', code: 'DUONG-MT', name: 'Dưỡng mắt', parentId: 'cat-001' },
] }}));

// EP-010 brands
await page.route('**/api/v1/brands**', r => r.fulfill({ json: { items: [
  { id: 'brand-001', code: 'APA', name: 'Apa' },
  { id: 'brand-002', code: 'CER', name: 'CeraVe' },
  { id: 'brand-003', code: 'LAR', name: 'La Roche-Posay' },
] }}));

// EP-007 products
const products = Array.from({length: 15}, (_, i) => ({
  id: `prod-${String(i+1).padStart(3,'0')}`,
  code: `SKU-${String(i+1).padStart(3,'0')}`,
  barcode: (i+1) % 4 === 0 ? null : `893601234${String(i+1).padStart(4,'0')}`,
  name: ['Kem dưỡng da chống nắng SPF50','Sữa rửa mặt CeraVe','Toner La Roche-Posay','Serum Vitamin C','Kem mắt chống thâm','Kem nền BB Cream','Son dưỡng môi SPF30','Gel rửa tay kháng khuẩn','Nước tẩy trang Micellar','Mặt nạ dưỡng ẩm','Kem tẩy tế bào chết','Tinh chất phục hồi da','Xịt khoáng dưỡng da','Dầu tẩy trang','Kem chống nắng vật lý'][i],
  imageUrl: null, unit: 'cái',
  costPrice: 50000 + (i+1)*5000, sellPrice: 85000 + (i+1)*7000,
  isActive: i !== 4, productType: 'standard',
  categoryId: ['cat-001','cat-002','cat-003','cat-001','cat-002'][i%5],
  brandId: ['brand-001','brand-002','brand-003'][i%3],
  brandName: ['Apa','CeraVe','La Roche-Posay'][i%3],
  supplierId: null, parentId: null,
  qtyOnHand: 10 + (i+1)*2, qtyDefective: 1, qtyInTransit: 0, qtyReserved: 1,
  qtyAvailable: i === 2 ? 0 : 8 + (i+1)*2,
  qtySoldUnconfirmed: 0, qtyConfirmed: 0,
  createdAt: '2026-12-01T03:00:00.000Z', updatedAt: '2026-12-01T03:00:00.000Z',
}));
await page.route('**/api/v1/products**', r => r.fulfill({ json: {
  items: products, totalCount: 15, page: 1, pageSize: 20, totalPages: 1
} }));

// EP-013 dashboard/summary
await page.route('**/api/v1/dashboard/summary**', r => r.fulfill({ json: {
  from: '2026-12-10', to: '2026-12-17', depotId: null,
  channels: [
    { id: 'ch1', name: 'Facebook', revenue: 30000000, revenueShare: 60, orderCount: 50, orderShare: 55.6, avgOrderValue: 600000, adSpend: null, profit: 9000000, profitMargin: 30, revenueChange: 12.5 },
    { id: 'ch2', name: 'Shopee', revenue: 15000000, revenueShare: 30, orderCount: 30, orderShare: 33.3, avgOrderValue: 500000, adSpend: null, profit: 4500000, profitMargin: 30, revenueChange: -5.2 },
    { id: 'ch3', name: 'Cửa hàng', revenue: 5000000, revenueShare: 10, orderCount: 10, orderShare: 11.1, avgOrderValue: 500000, adSpend: null, profit: 1500000, profitMargin: 30, revenueChange: 3.1 },
  ],
  totals: { revenue: 50000000, orderCount: 90, avgOrderValue: 555556, adSpend: null, profit: 15000000, profitMargin: 30, revenueChange: 8.3 },
} }));

// EP-014 dashboard/revenue — shape: { channels, data: [{ date, byChannel: [{revenue}] }] }
const revChannels = [
  { id: 'ch1', name: 'Facebook' },
  { id: 'ch2', name: 'Shopee' },
  { id: 'ch3', name: 'Cửa hàng' },
];
const revEntries = Array.from({length:14}, (_,i) => ({
  date: `2026-12-${String(4+i).padStart(2,'0')}`,
  byChannel: [
    { revenue: [1500000,1860000,1680000,2520000,2160000,2340000,3060000,2820000,2580000,3300000,3720000,3480000,3900000,4260000][i] },
    { revenue: [750000,930000,840000,1260000,1080000,1170000,1530000,1410000,1290000,1650000,1860000,1740000,1950000,2130000][i] },
    { revenue: [250000,310000,280000,420000,360000,390000,510000,470000,430000,550000,620000,580000,650000,710000][i] },
  ],
}));
await page.route('**/api/v1/dashboard/revenue**', r => r.fulfill({ json: { from:'2026-12-04', to:'2026-12-17', depotId:null, channels: revChannels, data: revEntries } }));

// EP-015 dashboard/order-status — shape: { statuses: [{ code, name, count, share }] }
await page.route('**/api/v1/dashboard/order-status**', r => r.fulfill({ json: {
  from:'2026-12-10', to:'2026-12-17', depotId:null,
  statuses: [
    { code:'pending',   name:'Chờ xử lý',    count:12, share:12.6 },
    { code:'confirmed', name:'Đã xác nhận',   count:8,  share:8.4 },
    { code:'shipping',  name:'Đang giao',     count:25, share:26.3 },
    { code:'delivered', name:'Đã giao',       count:45, share:47.4 },
    { code:'cancelled', name:'Đã huỷ',        count:5,  share:5.3 },
  ]
} }));

// EP-017 dashboard/top-products — shape: { products: [{ productId, productName, productCode, soldQty, revenue }] }
await page.route('**/api/v1/dashboard/top-products**', r => r.fulfill({ json: {
  from:'2026-12-10', to:'2026-12-17', depotId:null,
  products: products.slice(0,5).map((p,i) => ({ id:p.id, rank:i+1, code:p.code, name:p.name, qtySold:50-i*8, qtyReturned:i, revenue:(50-i*8)*p.sellPrice }))
} }));

// EP-016 inventory — shape: { totalQtyOnHand, totalCostValue, totalSellValue, asOf }
await page.route('**/api/v1/dashboard/inventory**', r => r.fulfill({ json: {
  depotId:null, totalQtyOnHand:248, totalCostValue:12000000, totalSellValue:18000000,
  asOf:'2026-12-17T03:00:00.000Z',
} }));

// Inject auth token
await page.goto('http://localhost:3000/login', { waitUntil: 'domcontentloaded' });
await page.evaluate(() => {
  const future = new Date(Date.now() + 8*60*60*1000).toISOString();
  localStorage.setItem('nhanhvn.auth', JSON.stringify({ accessToken:'mock-token-dev', expiresAt:future }));
});

// Dashboard
await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 20000 });
await page.waitForTimeout(3000);
await page.screenshot({ path: `${OUT}/10-dashboard.png` });
await page.screenshot({ path: `${OUT}/10-dashboard-full.png`, fullPage: true });
console.log('dashboard url:', page.url());

// Products
await page.goto('http://localhost:3000/products', { waitUntil: 'networkidle', timeout: 20000 });
await page.waitForTimeout(2000);
await page.screenshot({ path: `${OUT}/11-products.png` });
await page.screenshot({ path: `${OUT}/11-products-full.png`, fullPage: true });
console.log('products done');

// Store selector open
try {
  const combo = page.locator('[role="combobox"]').first();
  await combo.click({ timeout: 5000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/12-store-selector.png` });
  console.log('store selector done');
  // Select Cầu Giấy
  await page.getByRole('option', { name: 'Cầu Giấy' }).click({ timeout: 3000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/13-cau-giay.png` });
  console.log('cau giay done');
} catch(e) { console.log('store selector:', e.message.split('\n')[0]); }

await browser.close();
console.log('Done →', OUT);
