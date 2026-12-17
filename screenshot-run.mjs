import { chromium } from '@playwright/test';
import { mkdirSync } from 'fs';

const OUT = 'C:/Users/BN/AppData/Local/Temp/claude/screenshots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

// Screenshot 1: Login page
await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/01-login.png` });
console.log('01-login done');

// Inject mock auth token into localStorage (bypasses EP-004)
await page.evaluate(() => {
  const future = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(); // 8h from now
  localStorage.setItem('nhanhvn.auth', JSON.stringify({
    accessToken: 'mock-token-dev',
    expiresAt: future,
  }));
});

// Screenshot 2: Dashboard
await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 20000 });
await page.waitForTimeout(3000); // let cards load data
await page.screenshot({ path: `${OUT}/02-dashboard.png` });
await page.screenshot({ path: `${OUT}/02-dashboard-full.png`, fullPage: true });
console.log('02-dashboard done, url:', page.url());

// Screenshot 3: Products page
await page.goto('http://localhost:3000/products', { waitUntil: 'networkidle', timeout: 20000 });
await page.waitForTimeout(2000);
await page.screenshot({ path: `${OUT}/03-products.png` });
await page.screenshot({ path: `${OUT}/03-products-full.png`, fullPage: true });
console.log('03-products done');

// Screenshot 4: Products with store filter open
try {
  await page.click('[aria-label="Chọn cửa hàng"], [role="combobox"]', { timeout: 3000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/04-store-selector.png` });
  console.log('04-store-selector done');
  await page.keyboard.press('Escape');
} catch { console.log('store selector not found, skipping'); }

// Log any console errors
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 15000 });
await page.waitForTimeout(1000);

await browser.close();
console.log('\nConsole errors:', errors.length ? errors : 'none');
console.log('All screenshots saved to:', OUT);
