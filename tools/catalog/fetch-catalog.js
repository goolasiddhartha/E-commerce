// One-off helper: pulls an electronics catalog (titles, descriptions, prices and
// product photos) from the free DummyJSON demo API and stores it in
// backend/src/seed so the seed script works offline afterwards.
//   node tools/catalog/fetch-catalog.js
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', '..', 'backend', 'src', 'seed');
const IMG_DIR = path.join(OUT_DIR, 'images');
const MAX_IMAGES = 2;

// Our category -> [DummyJSON category, titles to take (null = all)]
const PLAN = [
  ['Smartphones', 'smartphones', (t) => !['iPhone 5s', 'iPhone 6'].includes(t)],
  ['Laptops', 'laptops', null],
  ['Tablets', 'tablets', null],
  ['Audio', 'mobile-accessories', (t) => /airpods|beats|echo|homepod/i.test(t)],
  ['Accessories', 'mobile-accessories', (t) => !/airpods|beats|echo|homepod|pedestal/i.test(t)],
];

const slugify = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function download(url, file) {
  const res = await fetch(encodeURI(url));
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

(async () => {
  fs.rmSync(IMG_DIR, { recursive: true, force: true });
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const products = [];
  for (const [category, source, keep] of PLAN) {
    const { products: list } = await getJson(`https://dummyjson.com/products/category/${source}?limit=0`);
    for (const p of list.filter((x) => !keep || keep(x.title))) {
      const slug = slugify(p.title);
      const images = [];
      for (const [i, url] of p.images.slice(0, MAX_IMAGES).entries()) {
        const file = `${slug}-${i + 1}.webp`;
        await download(url, path.join(IMG_DIR, file));
        images.push(file);
      }
      products.push({
        category,
        name: p.title,
        brand: p.brand || 'Generic',
        description: p.description,
        price: p.price,
        discountPercentage: p.discountPercentage,
        images,
      });
      console.log(`${category.padEnd(12)} ${p.title}`);
    }
  }
  fs.writeFileSync(path.join(OUT_DIR, 'catalog.json'), JSON.stringify(products, null, 2) + '\n');
  console.log(`Saved ${products.length} products.`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
