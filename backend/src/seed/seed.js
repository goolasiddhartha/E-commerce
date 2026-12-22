const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const { calcPrices } = require('../utils/pricing');
const { UPLOAD_DIR } = require('../middleware/upload');
const data = require('./data');
const catalog = require('./catalog.json');

// Fixed ids for seeded users, so a login token issued before a reseed still
// points at the same account afterwards (no surprise "session expired").
const seedUserId = (n) => `5eed0000000000000000${String(n).padStart(4, '0')}`;

const SRC_IMG_DIR = path.join(__dirname, 'images');
const SEED_IMG_DIR = path.join(UPLOAD_DIR, 'seed');
// Cache-busts images served with long max-age when the seed is re-run.
const SEED_VERSION = Date.now().toString(36);
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const ORDER_COUNT = 160;
const ORDER_WINDOW_DAYS = 45;

// Small deterministic PRNG so every seed run produces the same store.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261222);
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const chance = (p) => rand() < p;

function imageUrl(file) {
  fs.copyFileSync(path.join(SRC_IMG_DIR, file), path.join(SEED_IMG_DIR, file));
  return `/uploads/seed/${file}?v=${SEED_VERSION}`;
}

// Catalog prices are in USD; convert to rupees and round to Indian retail-style prices (e.g. 93,499).
const USD_TO_INR = 85;
const toInr = (usd) => Math.max(99, Math.round((usd * USD_TO_INR) / 100) * 100 - 1);

const emailFor = (name) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`;

// Status an order of a given age has reached, with a timeline that never runs past "now".
function lifecycle(createdAt, ageDays) {
  let status;
  if (ageDays < 1) status = chance(0.5) ? 'pending' : 'processing';
  else if (ageDays < 3) status = pick(['processing', 'processing', 'shipped', 'shipped', 'cancelled']);
  else if (ageDays < 7) status = pick(['shipped', 'shipped', 'delivered', 'delivered', 'cancelled']);
  else status = chance(0.9) ? 'delivered' : 'cancelled';
  return { status, history: timeline(createdAt, status) };
}

function timeline(createdAt, status) {
  const t = createdAt.getTime();
  const history = [{ status: 'pending', at: new Date(t), note: 'Order placed' }];
  if (status === 'cancelled') {
    history.push({ status: 'cancelled', at: new Date(t + 5 * HOUR), note: 'Cancelled by customer' });
  } else {
    const steps = [
      ['processing', 2 * HOUR, 'Payment confirmed, preparing your package'],
      ['shipped', 1.5 * DAY, 'Handed to courier'],
      ['delivered', 4 * DAY, 'Delivered to customer'],
    ];
    const order = ['pending', 'processing', 'shipped', 'delivered'];
    for (const [s, offset, note] of steps) {
      if (order.indexOf(s) > order.indexOf(status)) break;
      history.push({ status: s, at: new Date(Math.min(t + offset, Date.now() - 10 * 60 * 1000)), note });
    }
  }
  return history;
}

async function seed() {
  await connectDB(env.mongoUri);
  console.log('Clearing collections...');
  await Promise.all([User.deleteMany(), Category.deleteMany(), Product.deleteMany(), Cart.deleteMany(), Order.deleteMany()]);
  fs.rmSync(SEED_IMG_DIR, { recursive: true, force: true });
  fs.mkdirSync(SEED_IMG_DIR, { recursive: true });

  const now = Date.now();
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || 'Customer@123';

  const adminUser = await User.create({
    _id: seedUserId(0),
    name: 'Store Admin',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@shopcloud.test',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
    role: 'admin',
    createdAt: new Date(now - 200 * DAY),
  });
  const jane = await User.create({
    _id: seedUserId(1),
    name: 'Jane Customer',
    email: process.env.SEED_CUSTOMER_EMAIL || 'jane@shopcloud.test',
    password: customerPassword,
    shippingAddress: {
      fullName: 'Jane Customer',
      address: '221, 100 Feet Road, Indiranagar',
      city: 'Bengaluru',
      postalCode: '560038',
      country: 'India',
      phone: '+91 98450 12345',
    },
    createdAt: new Date(now - 120 * DAY),
  });

  const customers = [jane];
  for (const [i, [name, city, postalCode, street]] of data.customers.entries()) {
    customers.push(
      await User.create({
        _id: seedUserId(i + 2),
        name,
        email: emailFor(name),
        password: customerPassword,
        shippingAddress: {
          fullName: name,
          address: street,
          city,
          postalCode,
          country: 'India',
          phone: `+91 9${String(8000 + i * 73).slice(-4)} ${String(10000 + i * 3571).slice(-5)}`,
        },
        // Most joined before the order window; a few signed up recently.
        createdAt: new Date(now - (i < 20 ? int(50, 180) : int(1, 20)) * DAY - int(0, 23) * HOUR),
      })
    );
  }

  // Delivery partners, each covering a zone of cities.
  const deliveryPassword = process.env.SEED_DELIVERY_PASSWORD || 'Delivery@123';
  const partnerSpecs = [
    ['Ravi Kumar', process.env.SEED_DELIVERY_EMAIL || 'ravi@shopcloud.test', '+91 98860 44120', 'South India',
      ['Bengaluru', 'Hyderabad', 'Chennai', 'Kochi', 'Coimbatore', 'Visakhapatnam', 'Thiruvananthapuram', 'Vijayawada']],
    ['Arjun Mehta', 'arjun@shopcloud.test', '+91 99204 31877', 'West India',
      ['Mumbai', 'Pune', 'Ahmedabad', 'Surat', 'Vadodara', 'Indore']],
    ['Sandeep Yadav', 'sandeep@shopcloud.test', '+91 98110 52963', 'North & East India',
      ['New Delhi', 'Noida', 'Gurugram', 'Jaipur', 'Lucknow', 'Chandigarh', 'Kolkata']],
  ];
  const partners = [];
  for (const [k, [name, email, phone, zone, serviceCities]] of partnerSpecs.entries()) {
    partners.push(
      await User.create({
        _id: seedUserId(90 + k),
        name,
        email,
        password: deliveryPassword,
        role: 'delivery',
        phone,
        zone,
        serviceCities,
        createdAt: new Date(now - (150 - k * 20) * DAY),
      })
    );
  }
  const partnerFor = (city) => partners.find((p) => p.serviceCities.includes(city)) || partners[0];

  const categoryByName = {};
  for (const c of data.categories) {
    const { cover, ...fields } = c;
    const hero = catalog.find((p) => p.name === cover)
      || catalog.find((p) => p.category === c.name && data.featured.includes(p.name))
      || catalog.find((p) => p.category === c.name);
    categoryByName[c.name] = await Category.create({ ...fields, image: imageUrl(hero.images[0]) });
  }

  const lowStock = { 'Huawei Matebook X Pro': 3, 'Apple AirPods Max Silver': 4, 'Oppo K1': 2, 'Selfie Stick Monopod': 0 };
  const products = [];
  for (const [i, item] of catalog.entries()) {
    const price = toInr(item.price);
    const compareAtPrice = item.discountPercentage >= 10
      ? Math.round(price / (1 - item.discountPercentage / 100) / 100) * 100 - 1
      : null;
    const reviewers = [...customers].sort(() => rand() - 0.5).slice(0, int(1, 6));
    const p = new Product({
      name: item.name,
      brand: item.brand,
      description: item.description,
      price,
      compareAtPrice,
      countInStock: item.name in lowStock ? lowStock[item.name] : int(8, 60),
      featured: data.featured.includes(item.name),
      category: categoryByName[item.category]._id,
      images: item.images.map(imageUrl),
      reviews: reviewers.map((u) => {
        const [rating, comment] = pick(data.reviewSnippets);
        return { user: u._id, name: u.name, rating, comment };
      }),
      createdAt: new Date(now - (catalog.length - i) * 2 * DAY),
    });
    p.recalcRating();
    products.push(await p.save());
  }

  // Jane has saved a few things she is thinking about buying.
  const wish = ['Apple MacBook Pro 14 Inch Space Grey', 'Apple AirPods Max Silver', 'iPad Mini 2021 Starlight', 'Apple Watch Series 4 Gold'];
  await User.updateOne({ _id: jane._id }, { wishlist: wish.map((n) => products.find((p) => p.name === n)?._id).filter(Boolean) });

  // Cheaper items sell more often than flagship laptops and phones.
  const weighted = products.flatMap((p) => Array(p.price < 12000 ? 6 : p.price < 60000 ? 3 : 1).fill(p));

  const orders = [];
  for (let i = 0; i < ORDER_COUNT; i += 1) {
    // Skew towards recent days so the 14-day sales chart is busy.
    const ageDays = Math.pow(rand(), 1.4) * ORDER_WINDOW_DAYS;
    const createdAt = new Date(now - ageDays * DAY);
    const eligible = customers.slice(1).filter((u) => u.createdAt < createdAt);
    const user = pick(eligible.length ? eligible : customers.slice(1));

    const chosen = new Map();
    const lines = chance(0.6) ? 1 : int(2, 3);
    while (chosen.size < lines) chosen.set(pick(weighted).id, null);
    const items = [...chosen.keys()].map((id) => {
      const p = products.find((x) => x.id === id);
      return { product: p._id, name: p.name, image: p.images[0], price: p.price, qty: p.price < 4000 && chance(0.4) ? 2 : 1 };
    });

    const { status, history } = lifecycle(createdAt, ageDays);
    const paymentMethod = chance(0.7) ? 'card' : 'cod';
    const paidStep = paymentMethod === 'card'
      ? history.find((h) => h.status === 'processing')
      : history.find((h) => h.status === 'delivered');
    orders.push({
      user: user._id,
      items,
      shippingAddress: user.shippingAddress,
      paymentMethod,
      ...calcPrices(items),
      status,
      isPaid: Boolean(paidStep),
      paidAt: paidStep?.at,
      paymentResult: paidStep && paymentMethod === 'card'
        ? { id: `SIM-${createdAt.getTime().toString(36).toUpperCase()}`, status: 'COMPLETED' }
        : undefined,
      deliveredAt: history.find((h) => h.status === 'delivered')?.at,
      statusHistory: history,
      createdAt,
      updatedAt: history.at(-1).at,
    });
  }

  // Jane's own history: one delivered, one on its way, one being prepared.
  const janeOrders = [
    [['Apple Airpods', 1], ['Apple iPhone Charger', 1]], 20,
    [['Samsung Galaxy Tab White', 1]], 2,
    [['iPhone 12 Silicone Case with MagSafe Plum', 2]], 0.3,
  ];
  for (let k = 0; k < janeOrders.length; k += 2) {
    const ageDays = janeOrders[k + 1];
    const createdAt = new Date(now - ageDays * DAY);
    const items = janeOrders[k].map(([name, qty]) => {
      const p = products.find((x) => x.name === name);
      return { product: p._id, name: p.name, image: p.images[0], price: p.price, qty };
    });
    const forced = ageDays > 7 ? 'delivered' : ageDays > 1.5 ? 'shipped' : 'processing';
    const life = { status: forced, history: timeline(createdAt, forced) };
    const paid = life.history.find((h) => h.status === 'processing');
    orders.push({
      user: jane._id,
      items,
      shippingAddress: jane.shippingAddress,
      paymentMethod: 'card',
      ...calcPrices(items),
      status: life.status,
      isPaid: true,
      paidAt: paid.at,
      paymentResult: { id: `SIM-${createdAt.getTime().toString(36).toUpperCase()}`, status: 'COMPLETED' },
      deliveredAt: life.history.find((h) => h.status === 'delivered')?.at,
      statusHistory: life.history,
      createdAt,
      updatedAt: life.history.at(-1).at,
    });
  }

  // Everything that has shipped was carried by the partner for the customer's city.
  for (const o of orders) {
    if (!o.statusHistory.some((h) => h.status === 'shipped')) continue;
    const partner = partnerFor(o.shippingAddress.city);
    o.deliveryPartner = partner._id;
    for (const h of o.statusHistory) {
      if (h.status === 'shipped') h.note = `Shipped · handed to ${partner.name} for delivery`;
      if (h.status === 'delivered') h.note = `Delivered by ${partner.name}${o.paymentMethod === 'cod' ? ' · cash collected' : ''}`;
    }
  }

  await Order.insertMany(orders.sort((a, b) => a.createdAt - b.createdAt), { timestamps: false });

  console.log(
    `Seeded ${data.categories.length} categories, ${products.length} products, ${customers.length + 1 + partners.length} users, ${orders.length} orders.`
  );
  console.log(`Admin login:    ${adminUser.email}`);
  console.log(`Customer login: ${jane.email}`);
  console.log(`Delivery login: ${partners[0].email}`);
  console.log('Passwords are SEED_ADMIN_PASSWORD / SEED_CUSTOMER_PASSWORD / SEED_DELIVERY_PASSWORD in backend/.env');
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
