const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const { calcPrices } = require('../utils/pricing');

const PRODUCT_FIELDS = 'name slug price images countInStock isActive';

async function getOrCreateCart(userId) {
  return (await Cart.findOne({ user: userId })) || Cart.create({ user: userId, items: [] });
}

// Drops deleted/inactive/out-of-stock products and clamps quantities to available stock.
async function buildCartResponse(cart) {
  await cart.populate('items.product', PRODUCT_FIELDS);
  let changed = false;
  cart.items = cart.items.filter((i) => {
    const ok = i.product && i.product.isActive && i.product.countInStock > 0;
    if (!ok) changed = true;
    return ok;
  });
  for (const item of cart.items) {
    if (item.qty > item.product.countInStock) {
      item.qty = item.product.countInStock;
      changed = true;
    }
  }
  if (changed) await cart.save();

  const items = cart.items.map((i) => ({
    product: {
      _id: i.product._id,
      name: i.product.name,
      slug: i.product.slug,
      price: i.product.price,
      image: i.product.images[0] || null,
      countInStock: i.product.countInStock,
    },
    qty: i.qty,
  }));
  return {
    items,
    itemCount: items.reduce((n, i) => n + i.qty, 0),
    ...calcPrices(items.map((i) => ({ price: i.product.price, qty: i.qty }))),
  };
}

async function loadAvailableProduct(productId) {
  const product = await Product.findById(productId).select(PRODUCT_FIELDS);
  if (!product || !product.isActive) throw ApiError.notFound('Product not found');
  if (product.countInStock < 1) throw ApiError.badRequest(`${product.name} is out of stock`);
  return product;
}

function upsertItem(cart, product, qty) {
  const existing = cart.items.find((i) => i.product.equals(product._id));
  const newQty = Math.min((existing?.qty || 0) + qty, product.countInStock, 99);
  if (existing) existing.qty = newQty;
  else cart.items.push({ product: product._id, qty: newQty });
}

async function getCart(req, res) {
  res.json(await buildCartResponse(await getOrCreateCart(req.user._id)));
}

async function addItem(req, res) {
  const product = await loadAvailableProduct(req.body.productId);
  const cart = await getOrCreateCart(req.user._id);
  upsertItem(cart, product, req.body.qty);
  await cart.save();
  res.json(await buildCartResponse(cart));
}

async function mergeItems(req, res) {
  const cart = await getOrCreateCart(req.user._id);
  for (const { productId, qty } of req.body.items) {
    const product = await Product.findById(productId).select(PRODUCT_FIELDS);
    if (product && product.isActive && product.countInStock > 0) upsertItem(cart, product, qty);
  }
  await cart.save();
  res.json(await buildCartResponse(cart));
}

async function updateItem(req, res) {
  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.find((i) => i.product.equals(req.params.productId));
  if (!item) throw ApiError.notFound('Item not in cart');
  const product = await loadAvailableProduct(req.params.productId);
  if (req.body.qty > product.countInStock) {
    throw ApiError.badRequest(`Only ${product.countInStock} of ${product.name} available`);
  }
  item.qty = req.body.qty;
  await cart.save();
  res.json(await buildCartResponse(cart));
}

async function removeItem(req, res) {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = cart.items.filter((i) => !i.product.equals(req.params.productId));
  await cart.save();
  res.json(await buildCartResponse(cart));
}

async function clearCart(req, res) {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = [];
  await cart.save();
  res.json(await buildCartResponse(cart));
}

module.exports = { getCart, addItem, mergeItems, updateItem, removeItem, clearCart };
