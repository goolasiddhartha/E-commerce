// Drives a local Chrome/Edge through every ShopCloud flow, saves screenshots and builds a PDF walkthrough.
// Prerequisites: backend on :5000 (freshly seeded with npm run seed) and frontend on :4200.
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const BASE = process.env.APP_URL || 'http://localhost:4200';
const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = path.join(__dirname, 'out');
const PDF_PATH = path.join(ROOT, 'docs', 'ShopCloud-UI-Walkthrough.pdf');
const DESKTOP = { width: 1366, height: 768 };
const MOBILE = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

const env = readEnv(path.join(ROOT, 'backend', '.env'));
const CUSTOMER = { email: env.SEED_CUSTOMER_EMAIL, password: env.SEED_CUSTOMER_PASSWORD };
const ADMIN = { email: env.SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD };

const shots = [];
let page;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function settle() {
  await page.waitForNetworkIdle({ idleTime: 400, timeout: 15000 }).catch(() => {});
  await sleep(500);
}

async function go(url) {
  await page.goto(BASE + url, { waitUntil: 'networkidle0' });
  await settle();
}

async function clickText(selector, text) {
  await page.locator(`${selector}::-p-text(${text})`).click();
  await settle();
}

async function hideToasts() {
  await page.evaluate(() => document.querySelectorAll('app-toasts .toast').forEach((t) => t.remove()));
}

async function shot(section, title, caption, { fullPage = true, keepToasts = false } = {}) {
  if (!keepToasts) await hideToasts();
  const file = path.join(OUT_DIR, `${String(shots.length + 1).padStart(2, '0')}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
  await page.screenshot({ path: file, fullPage });
  shots.push({ section, title, caption, file, url: page.url().replace(BASE, '') || '/' });
  console.log(`  ✓ ${shots.length}. ${title}`);
}

async function login({ email, password }) {
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.keyboard.press('Enter')]);
  await settle();
}

async function run() {
  const executablePath = BROWSERS.find((p) => fs.existsSync(p));
  if (!executablePath) throw new Error('No Chrome/Edge found. Set CHROME_PATH.');
  if (!CUSTOMER.email || !ADMIN.email) throw new Error('SEED_* credentials missing from backend/.env');

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(PDF_PATH), { recursive: true });

  const browser = await puppeteer.launch({ executablePath, headless: true, defaultViewport: DESKTOP });
  page = await browser.newPage();

  try {
    const S1 = '1. Sign in';
    const S2 = '2. Browse the store';
    const S3 = '3. Cart, checkout and payment';
    const S4 = '4. Admin: manage the store';
    const S5 = '5. Customer sees the update';
    const S6 = '6. Mobile and other screens';

    console.log('Sign in');
    await go('/');
    await shot(S1, 'Login page', 'Every visitor starts here: opening the site without a session redirects to the login page. The left panel introduces the store and its categories.', { fullPage: false });
    await go('/register');
    await shot(S1, 'Create an account', 'New customers can sign up in under a minute. The form is validated in the browser and again by the API, and passwords are hashed with bcrypt.', { fullPage: false });
    await go('/login');
    await page.locator('#email').fill('not-an-account@example.test');
    await page.locator('#password').fill('wrong-password');
    await page.keyboard.press('Enter');
    await settle();
    await shot(S1, 'Wrong password', 'Invalid credentials get a generic error, so the page never reveals which emails have accounts.', { fullPage: false });
    await page.locator('#email').fill('');
    await page.locator('#password').fill('');
    await login(CUSTOMER);
    await shot(S1, 'Logged in: personal home page', 'After login Jane lands on her home page: a personal greeting, her latest order with its live status, and featured products.', { fullPage: false, keepToasts: true });

    console.log('Browse');
    await shot(S2, 'Home page (full)', 'The full home page: categories with product photos, today\'s deals, store benefits, featured and top-rated products.');
    await go('/shop');
    await shot(S2, 'All products', 'The catalog of 35 real products with category, price and availability filters, sorting and pagination.');
    await go('/shop?category=laptops&sort=price_desc');
    await shot(S2, 'Laptops, most expensive first', 'Picking a category from the dark menu bar and sorting by price. Filters live in the URL, so a result can be bookmarked or shared.');
    await go('/shop?q=iphone');
    await shot(S2, 'Search for "iphone"', 'Search from the header matches product names, brands and descriptions.');
    await go('/product/iphone-13-pro');
    await shot(S2, 'Product page: iPhone 13 Pro', 'Photo gallery, discount, stock level, quantity selector and customer reviews.');
    await clickText('button', 'Add to cart');
    await shot(S2, 'Added to cart', 'A confirmation appears and the cart counter in the header goes up.', { fullPage: false, keepToasts: true });
    await go('/product/apple-airpods');
    await page.locator('button[aria-label="Increase quantity"]').click();
    await clickText('button', 'Add to cart');
    await shot(S2, 'Second item: AirPods x2', 'Jane adds two pairs of AirPods as well.', { fullPage: false, keepToasts: true });

    console.log('Checkout');
    await go('/cart');
    await shot(S3, 'Shopping cart', 'Quantities can be changed or removed. GST and shipping are calculated by the server (18% GST, free shipping over ₹999).');
    await go('/checkout');
    await shot(S3, 'Checkout', 'The saved shipping address is filled in. Jane chooses card payment and reviews the order total.');
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.locator('button::-p-text(Place order)').click()]);
    await settle();
    await shot(S3, 'Order placed', 'The order is created and stock is reserved. A card order waits for payment in the "pending" state.');
    await page.locator('.pay-box button').click();
    await settle();
    await shot(S3, 'Payment successful', 'Demo payment gateway: the order is marked paid with a reference number and moves to "processing". No real card is charged.');
    const orderUrl = page.url().replace(BASE, '').split('?')[0];
    await go('/account/orders');
    await shot(S3, 'My orders', 'Jane\'s order history, including older delivered and shipped orders, with payment and delivery status.');
    await go('/account/profile');
    await shot(S3, 'Profile', 'Customers can update their details, change their password and keep a default shipping address.');

    console.log('Admin');
    await page.evaluate(() => localStorage.clear());
    await go('/login');
    await login(ADMIN);
    await shot(S4, 'Admin dashboard', 'Signing in as the store admin opens the dashboard: revenue, orders and users, 14-day sales chart, orders by status, best sellers, low-stock alerts and recent orders.');
    await go('/admin/orders');
    await shot(S4, 'All orders', 'Every customer order with status filters. Jane\'s new order is at the top, paid and waiting to be shipped.');
    await page.locator('tbody tr:first-child button::-p-text(Ship)').click();
    await settle();
    await shot(S4, 'Order shipped', 'The admin clicks "Ship". The order moves to "shipped" and the next allowed step becomes "Deliver".', { fullPage: false, keepToasts: true });
    await go('/admin/products');
    await shot(S4, 'Products', 'Product list with search, visibility and stock, plus edit and delete actions.');
    await page.locator('a::-p-text(Edit)').click();
    await settle();
    await shot(S4, 'Edit a product', 'Product editor with photo upload, main-image choice, price, discount, stock and featured flag.');
    await go('/admin/products/new');
    await page.locator('button[type=submit]').click();
    await sleep(300);
    await shot(S4, 'Form validation', 'Required fields are highlighted when the admin tries to save an incomplete product.', { fullPage: false });
    await go('/admin/categories');
    await shot(S4, 'Categories', 'Create, rename and delete categories. A category that still has products cannot be deleted.');
    await go('/admin/users');
    await shot(S4, 'Users', 'Registered customers and admins, with role changes and account removal.');

    console.log('Customer again');
    await page.evaluate(() => localStorage.clear());
    await go('/login');
    await login(CUSTOMER);
    await go(orderUrl);
    await shot(S5, 'Order tracking', 'Back in Jane\'s account, the same order now shows "shipped" with the full timeline: placed, paid, shipped.');
    await page.locator('button::-p-text(Hi,)').click();
    await sleep(300);
    await shot(S5, 'Account menu and logout', 'The account menu shows who is signed in, with links to orders, profile and log out.', { fullPage: false });
    await page.locator('.dropdown button::-p-text(Log out)').click();
    await settle();
    await shot(S5, 'Logged out', 'Logging out returns to the login page. Store pages are not reachable again until the next login.', { fullPage: false });

    console.log('Mobile');
    await page.setViewport(MOBILE);
    await go('/login');
    await shot(S6, 'Mobile login', 'Mobile layout (390 px wide): the brand panel shrinks to a header above the form.');
    await login(CUSTOMER);
    await shot(S6, 'Mobile home', 'The menu collapses behind a button and the search bar moves below the logo.');
    await go('/product/samsung-galaxy-s10');
    await shot(S6, 'Mobile product page', 'Product details and reviews in a single column.');
    await page.setViewport(DESKTOP);
    await go('/this-page-does-not-exist');
    await shot(S6, 'Page not found', 'A friendly 404 page for unknown addresses.', { fullPage: false });

    console.log('Building PDF');
    await buildPdf(browser);
    console.log(`\nSaved ${shots.length} screenshots to ${OUT_DIR}`);
    console.log(`PDF: ${PDF_PATH}`);
  } finally {
    await browser.close();
  }
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function buildPdf(browser) {
  // Screens are captured in story order: login, shopping, payment, admin, customer again.
  const sections = [...new Set(shots.map((s) => s.section))];
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 14mm 12mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #111827; margin: 0; }
    .cover { height: 265mm; display: flex; flex-direction: column; justify-content: center; page-break-after: always; }
    .badge { display: inline-block; background: #eef2ff; color: #4f46e5; font-weight: 700; padding: 4px 12px; border-radius: 999px; font-size: 11pt; }
    .cover h1 { font-size: 30pt; margin: 14px 0 6px; line-height: 1.15; }
    .cover h2 { font-size: 15pt; color: #4f46e5; font-weight: 600; margin: 0 0 24px; }
    .cover p { color: #4b5563; font-size: 11pt; max-width: 150mm; }
    .meta { margin-top: 30px; font-size: 10pt; color: #6b7280; }
    .toc { page-break-after: always; }
    .toc h2 { font-size: 18pt; }
    .toc h3 { font-size: 12pt; margin: 14px 0 4px; color: #4f46e5; }
    .toc ol { margin: 0; padding-left: 20px; font-size: 10.5pt; }
    .shot { page-break-before: always; }
    .shot:first-of-type { page-break-before: auto; }
    .sec { font-size: 9pt; text-transform: uppercase; letter-spacing: 0.08em; color: #6b7280; font-weight: 700; }
    .shot h2 { font-size: 16pt; margin: 2px 0 4px; }
    .url { font-family: Consolas, monospace; font-size: 9pt; color: #4f46e5; }
    .cap { font-size: 10.5pt; color: #374151; margin: 6px 0 10px; }
    .frame { border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden; text-align: center; background: #f9fafb; }
    .frame img { max-width: 100%; max-height: 225mm; display: inline-block; vertical-align: top; }
    .mobile .frame img { max-height: 225mm; max-width: 95mm; }
  </style></head><body>
    <section class="cover">
      <span class="badge">Capstone project · UI walkthrough</span>
      <h1>Cloud-Based E-Commerce Application with Automated DevOps Deployment</h1>
      <h2>ShopCloud — MEAN stack (MongoDB · Express · Angular · Node.js)</h2>
      <p>An end-to-end walkthrough of ShopCloud, an online electronics store. It follows one story from start to finish:
      the customer Jane logs in, browses phones and laptops, buys an iPhone and AirPods and pays; the store admin
      ships her order; and Jane sees the update in her account. All screenshots were captured automatically from the
      running application with a headless browser.</p>
      <div class="meta">${esc(date)} · ${shots.length} screens</div>
    </section>
    <section class="toc"><h2>Contents</h2>
      ${sections.map((sec) => `<h3>${esc(sec)}</h3><ol start="${shots.findIndex((s) => s.section === sec) + 1}">${shots.filter((s) => s.section === sec).map((s) => `<li>${esc(s.title)}</li>`).join('')}</ol>`).join('')}
    </section>
    ${shots.map((s, i) => `<section class="shot${s.title.startsWith('Mobile') ? ' mobile' : ''}">
      <div class="sec">${esc(s.section)}</div>
      <h2>${i + 1}. ${esc(s.title)}</h2>
      <div class="url">${esc(s.url)}</div>
      <p class="cap">${esc(s.caption)}</p>
      <div class="frame"><img src="data:image/png;base64,${fs.readFileSync(s.file).toString('base64')}"></div>
    </section>`).join('\n')}
  </body></html>`;

  const pdfPage = await browser.newPage();
  await pdfPage.setContent(html, { waitUntil: 'load', timeout: 120000 });
  await pdfPage.pdf({
    path: PDF_PATH,
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#9ca3af">ShopCloud UI walkthrough · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    margin: { top: '14mm', bottom: '16mm', left: '12mm', right: '12mm' },
  });
  await pdfPage.close();
}

run().catch((err) => {
  console.error('\nCapture failed:', err.message);
  process.exit(1);
});
