process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/shopcloud_test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Product = require('../src/models/Product');

const address = {
  fullName: 'Test User',
  address: '1 Test Street',
  city: 'Testville',
  postalCode: '12345',
  country: 'Testland',
  phone: '+1 555 0100',
};

let adminToken;
let userToken;
let category;
let product;

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

before(async () => {
  await connectDB(env.mongoUri);
  await mongoose.connection.dropDatabase();
  await Promise.all([User.init(), Product.init(), Category.init()]);
  await User.create({ name: 'Admin', email: 'admin@test.local', password: 'secret123', role: 'admin' });
  adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@test.local', password: 'secret123' })).body.token;
  category = await Category.create({ name: 'Gadgets' });
  product = await Product.create({
    name: 'Test Phone', description: 'A phone', brand: 'Acme', category: category._id, price: 500, countInStock: 3,
  });
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('auth', () => {
  it('registers a user and never returns the password', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Jane', email: 'Jane@Test.local', password: 'secret123' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'jane@test.local');
    assert.equal(res.body.user.password, undefined);
    assert.ok(res.body.token);
    userToken = res.body.token;
  });

  it('rejects duplicate emails', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Jane', email: 'jane@test.local', password: 'secret123' });
    assert.equal(res.status, 409);
  });

  it('rejects invalid input', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: '', email: 'nope', password: '1' });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.length > 0);
  });

  it('rejects a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'jane@test.local', password: 'wrong-pass' });
    assert.equal(res.status, 401);
  });

  it('returns the current user for a valid token only', async () => {
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
    assert.equal((await request(app).get('/api/auth/me').set(bearer('garbage'))).status, 401);
    const res = await request(app).get('/api/auth/me').set(bearer(userToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, 'customer');
  });
});

describe('products', () => {
  it('lists, searches and filters products', async () => {
    const all = await request(app).get('/api/products');
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 1);

    const search = await request(app).get('/api/products?q=phone');
    assert.equal(search.body.items[0].name, 'Test Phone');

    assert.equal((await request(app).get('/api/products?maxPrice=10')).body.total, 0);
    assert.equal((await request(app).get('/api/products?category=gadgets')).body.total, 1);
    assert.equal((await request(app).get('/api/products?category=nope')).body.total, 0);
  });

  it('gets a product by slug and 404s on unknown ids', async () => {
    const res = await request(app).get('/api/products/test-phone');
    assert.equal(res.status, 200);
    assert.equal(res.body._id, String(product._id));
    assert.equal((await request(app).get('/api/products/507f1f77bcf86cd799439011')).status, 404);
  });

  it('only lets admins create products', async () => {
    const body = { name: 'Widget', description: 'A widget', category: String(category._id), price: 10, countInStock: 5 };
    assert.equal((await request(app).post('/api/products').send(body)).status, 401);
    assert.equal((await request(app).post('/api/products').set(bearer(userToken)).send(body)).status, 403);
    const res = await request(app).post('/api/products').set(bearer(adminToken)).send(body);
    assert.equal(res.status, 201);
    assert.equal(res.body.slug, 'widget');
  });

  it('hides inactive products from customers', async () => {
    const res = await request(app).put('/api/products/widget').set(bearer(adminToken)).send({ isActive: false });
    assert.equal(res.status, 404);
    const w = await Product.findOne({ slug: 'widget' });
    await request(app).put(`/api/products/${w._id}`).set(bearer(adminToken)).send({ isActive: false }).expect(200);
    assert.equal((await request(app).get('/api/products/widget')).status, 404);
    assert.equal((await request(app).get('/api/products/widget').set(bearer(adminToken))).status, 200);
  });

  it('adds a review and updates the rating', async () => {
    const res = await request(app).post(`/api/products/${product._id}/reviews`)
      .set(bearer(userToken)).send({ rating: 4, comment: 'Nice phone' });
    assert.equal(res.status, 201);
    assert.equal(res.body.rating, 4);
    assert.equal(res.body.numReviews, 1);
  });
});

describe('cart and orders', () => {
  let orderId;

  it('adds items to the cart and caps quantity at stock', async () => {
    const res = await request(app).post('/api/cart/items').set(bearer(userToken)).send({ productId: String(product._id), qty: 10 });
    assert.equal(res.status, 200);
    assert.equal(res.body.items[0].qty, 3);
    assert.equal(res.body.itemsPrice, 1500);
    assert.equal(res.body.shippingPrice, 0);
  });

  it('updates cart quantity', async () => {
    const res = await request(app).put(`/api/cart/items/${product._id}`).set(bearer(userToken)).send({ qty: 2 });
    assert.equal(res.status, 200);
    assert.equal(res.body.itemCount, 2);
  });

  it('places an order, reserves stock and clears the cart', async () => {
    const res = await request(app).post('/api/orders').set(bearer(userToken)).send({ shippingAddress: address, paymentMethod: 'card' });
    assert.equal(res.status, 201);
    assert.equal(res.body.status, 'pending');
    assert.equal(res.body.totalPrice, 1180); // 2 x 500 + 18% GST, free shipping
    orderId = res.body._id;

    assert.equal((await Product.findById(product._id)).countInStock, 1);
    const cart = await request(app).get('/api/cart').set(bearer(userToken));
    assert.equal(cart.body.items.length, 0);
  });

  it('rejects an order with an empty cart', async () => {
    const res = await request(app).post('/api/orders').set(bearer(userToken)).send({ shippingAddress: address, paymentMethod: 'cod' });
    assert.equal(res.status, 400);
  });

  it('simulates payment exactly once', async () => {
    const res = await request(app).post(`/api/orders/${orderId}/pay`).set(bearer(userToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.isPaid, true);
    assert.equal(res.body.status, 'processing');
    assert.equal((await request(app).post(`/api/orders/${orderId}/pay`).set(bearer(userToken))).status, 400);
  });

  it('hides orders from other customers', async () => {
    const other = await request(app).post('/api/auth/register').send({ name: 'Bob', email: 'bob@test.local', password: 'secret123' });
    const res = await request(app).get(`/api/orders/${orderId}`).set(bearer(other.body.token));
    assert.equal(res.status, 404);
  });

  it('enforces valid admin status transitions', async () => {
    const bad = await request(app).put(`/api/orders/${orderId}/status`).set(bearer(adminToken)).send({ status: 'delivered' });
    assert.equal(bad.status, 400);
    const ok = await request(app).put(`/api/orders/${orderId}/status`).set(bearer(adminToken)).send({ status: 'shipped' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.status, 'shipped');
  });

  it('restores stock when an order is cancelled', async () => {
    await request(app).post('/api/cart/items').set(bearer(userToken)).send({ productId: String(product._id), qty: 1 });
    const order = await request(app).post('/api/orders').set(bearer(userToken)).send({ shippingAddress: address, paymentMethod: 'cod' });
    assert.equal(order.status, 201);
    assert.equal((await Product.findById(product._id)).countInStock, 0);
    const res = await request(app).post(`/api/orders/${order.body._id}/cancel`).set(bearer(userToken));
    assert.equal(res.status, 200);
    assert.equal((await Product.findById(product._id)).countInStock, 1);
  });

  it('merges a guest cart after login', async () => {
    const res = await request(app).post('/api/cart/merge').set(bearer(userToken))
      .send({ items: [{ productId: String(product._id), qty: 5 }, { productId: '507f1f77bcf86cd799439011', qty: 1 }] });
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].qty, 1);
  });
});

describe('admin', () => {
  it('returns dashboard stats for admins only', async () => {
    assert.equal((await request(app).get('/api/admin/stats').set(bearer(userToken))).status, 403);
    const res = await request(app).get('/api/admin/stats').set(bearer(adminToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.totals.orders, 2);
    assert.equal(res.body.salesByDay.length, 14);
  });

  it('blocks deleting a category that still has products', async () => {
    const res = await request(app).delete(`/api/categories/${category._id}`).set(bearer(adminToken));
    assert.equal(res.status, 409);
  });
});

describe('delivery partners', () => {
  let ravi;
  let raviToken;
  let otherToken;
  let orderId;

  before(async () => {
    ravi = await User.create({ name: 'Ravi', email: 'ravi@test.local', password: 'secret123', role: 'delivery', serviceCities: ['Testville'] });
    await User.create({ name: 'Other', email: 'other-rider@test.local', password: 'secret123', role: 'delivery', serviceCities: ['Elsewhere'] });
    raviToken = (await request(app).post('/api/auth/login').send({ email: 'ravi@test.local', password: 'secret123' })).body.token;
    otherToken = (await request(app).post('/api/auth/login').send({ email: 'other-rider@test.local', password: 'secret123' })).body.token;
    const stocked = await Product.create({ name: 'Rider Test Case', description: 'A case', brand: 'Acme', category: category._id, price: 1000, countInStock: 5 });
    await request(app).post('/api/cart/items').set(bearer(userToken)).send({ productId: String(stocked._id), qty: 1 });
    const order = await request(app).post('/api/orders').set(bearer(userToken)).send({ shippingAddress: address, paymentMethod: 'cod' });
    assert.equal(order.status, 201);
    orderId = order.body._id;
  });

  it('keeps customers and admins out of the delivery app', async () => {
    assert.equal((await request(app).get('/api/delivery/orders').set(bearer(userToken))).status, 403);
    assert.equal((await request(app).get('/api/delivery/orders').set(bearer(adminToken))).status, 403);
  });

  it('assigns a shipped order to the partner covering the customer city', async () => {
    const res = await request(app).put(`/api/orders/${orderId}/status`).set(bearer(adminToken)).send({ status: 'shipped' });
    assert.equal(res.status, 200);
    assert.equal(res.body.deliveryPartner.name, 'Ravi');
    assert.match(res.body.statusHistory.at(-1).note, /handed to Ravi/);
  });

  it('shows the partner their run sheet with cash to collect', async () => {
    const res = await request(app).get('/api/delivery/orders').set(bearer(raviToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.summary.toDeliver, 1);
    assert.equal(res.body.summary.codToCollect, res.body.items[0].totalPrice);
    const other = await request(app).get('/api/delivery/orders').set(bearer(otherToken));
    assert.equal(other.body.items.length, 0);
  });

  it('only lets the assigned partner act on a delivery', async () => {
    const res = await request(app).post(`/api/delivery/orders/${orderId}/deliver`).set(bearer(otherToken)).send({ cashCollected: true });
    assert.equal(res.status, 404);
  });

  it('records a failed attempt without closing the order', async () => {
    const res = await request(app).post(`/api/delivery/orders/${orderId}/attempt`).set(bearer(raviToken)).send({ reason: 'Customer not available' });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'shipped');
    assert.equal(res.body.deliveryAttempts.length, 1);
    const bad = await request(app).post(`/api/delivery/orders/${orderId}/attempt`).set(bearer(raviToken)).send({ reason: 'Felt like it' });
    assert.equal(bad.status, 400);
  });

  it('requires cash confirmation for cash on delivery, then marks it delivered and paid', async () => {
    const missing = await request(app).post(`/api/delivery/orders/${orderId}/deliver`).set(bearer(raviToken)).send({});
    assert.equal(missing.status, 400);
    const res = await request(app).post(`/api/delivery/orders/${orderId}/deliver`).set(bearer(raviToken)).send({ cashCollected: true });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'delivered');
    assert.equal(res.body.isPaid, true);
    const again = await request(app).post(`/api/delivery/orders/${orderId}/deliver`).set(bearer(raviToken)).send({ cashCollected: true });
    assert.equal(again.status, 400);
  });

  it('lets the customer see who delivered and the admin see the fleet', async () => {
    const mine = await request(app).get(`/api/orders/${orderId}`).set(bearer(userToken));
    assert.equal(mine.body.deliveryPartner.name, 'Ravi');
    const fleet = await request(app).get('/api/admin/delivery-partners').set(bearer(adminToken));
    assert.equal(fleet.status, 200);
    const row = fleet.body.find((p) => p.name === 'Ravi');
    assert.equal(row.deliveredToday, 1);
    assert.equal(row.active, 0);
    assert.equal(String(ravi._id), String(row._id));
  });
});

describe('wishlist', () => {
  let saved;

  before(async () => {
    saved = await Product.create({ name: 'Wishlist Tablet', description: 'A tablet', brand: 'Acme', category: category._id, price: 2000, countInStock: 2 });
  });

  it('needs a login', async () => {
    assert.equal((await request(app).get('/api/wishlist')).status, 401);
  });

  it('saves a product once and lists it', async () => {
    const first = await request(app).post(`/api/wishlist/${saved._id}`).set(bearer(userToken));
    assert.equal(first.status, 201);
    const again = await request(app).post(`/api/wishlist/${saved._id}`).set(bearer(userToken));
    assert.deepEqual(again.body.ids.filter((id) => id === String(saved._id)).length, 1);
    const list = await request(app).get('/api/wishlist').set(bearer(userToken));
    assert.equal(list.status, 200);
    assert.equal(list.body.items[0].name, 'Wishlist Tablet');
  });

  it('rejects unknown products and hides ones taken off sale', async () => {
    assert.equal((await request(app).post('/api/wishlist/507f1f77bcf86cd799439011').set(bearer(userToken))).status, 404);
    assert.equal((await request(app).post('/api/wishlist/not-an-id').set(bearer(userToken))).status, 404);
    await Product.updateOne({ _id: saved._id }, { isActive: false });
    const list = await request(app).get('/api/wishlist').set(bearer(userToken));
    assert.equal(list.body.items.length, 0);
    await Product.updateOne({ _id: saved._id }, { isActive: true });
  });

  it('removes a saved product', async () => {
    const res = await request(app).delete(`/api/wishlist/${saved._id}`).set(bearer(userToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.ids.includes(String(saved._id)), false);
  });
});
