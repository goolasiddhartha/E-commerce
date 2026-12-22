const crypto = require('crypto');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { calcPrices } = require('../utils/pricing');

const TRANSITIONS = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

async function restoreStock(items) {
  await Promise.all(
    items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { countInStock: i.qty } }))
  );
}

async function loadOrderFor(req) {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) throw ApiError.notFound('Order not found');
  if (req.user.role !== 'admin' && !order.user?._id.equals(req.user._id)) throw ApiError.notFound('Order not found');
  return order;
}

async function createOrder(req, res) {
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
  const lines = (cart?.items || []).filter((i) => i.product && i.product.isActive);
  if (!lines.length) throw ApiError.badRequest('Your cart is empty');

  // Reserve stock atomically per item; roll back on any failure (works without a replica set).
  const reserved = [];
  try {
    for (const line of lines) {
      const r = await Product.updateOne(
        { _id: line.product._id, isActive: true, countInStock: { $gte: line.qty } },
        { $inc: { countInStock: -line.qty } }
      );
      if (r.modifiedCount !== 1) {
        throw ApiError.conflict(`Not enough stock for "${line.product.name}". Please update your cart.`);
      }
      reserved.push({ product: line.product._id, qty: line.qty });
    }
  } catch (err) {
    await restoreStock(reserved);
    throw err;
  }

  const items = lines.map((l) => ({
    product: l.product._id,
    name: l.product.name,
    image: l.product.images[0],
    price: l.product.price,
    qty: l.qty,
  }));
  const status = req.body.paymentMethod === 'cod' ? 'processing' : 'pending';

  let order;
  try {
    order = await Order.create({
      user: req.user._id,
      items,
      shippingAddress: req.body.shippingAddress,
      paymentMethod: req.body.paymentMethod,
      ...calcPrices(items),
      status,
      statusHistory: [{ status, note: 'Order placed' }],
    });
  } catch (err) {
    await restoreStock(reserved);
    throw err;
  }

  cart.items = [];
  await cart.save();
  await User.updateOne({ _id: req.user._id }, { shippingAddress: req.body.shippingAddress });

  res.status(201).json(order);
}

async function myOrders(req, res) {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json(orders);
}

async function getOrder(req, res) {
  res.json(await loadOrderFor(req));
}

// Simulated card payment: no card data is collected or sent anywhere.
async function payOrder(req, res) {
  const order = await loadOrderFor(req);
  if (!order.user?._id.equals(req.user._id)) throw ApiError.forbidden('Only the customer can pay for this order');
  if (order.paymentMethod !== 'card') throw ApiError.badRequest('This order is paid on delivery');
  if (order.isPaid) throw ApiError.badRequest('Order is already paid');
  if (order.status === 'cancelled') throw ApiError.badRequest('Order is cancelled');

  order.isPaid = true;
  order.paidAt = new Date();
  order.paymentResult = { id: `SIM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`, status: 'COMPLETED' };
  order.status = 'processing';
  order.statusHistory.push({ status: 'processing', note: 'Payment received' });
  await order.save();
  res.json(order);
}

async function applyStatus(order, status, note) {
  if (!TRANSITIONS[order.status].includes(status)) {
    throw ApiError.badRequest(`Cannot change status from ${order.status} to ${status}`);
  }
  order.status = status;
  order.statusHistory.push({ status, note });
  if (status === 'delivered') {
    order.deliveredAt = new Date();
    if (order.paymentMethod === 'cod' && !order.isPaid) {
      order.isPaid = true;
      order.paidAt = new Date();
    }
  }
  if (status === 'cancelled') await restoreStock(order.items);
  await order.save();
  return order;
}

async function cancelOrder(req, res) {
  const order = await loadOrderFor(req);
  if (!['pending', 'processing'].includes(order.status)) {
    throw ApiError.badRequest('Only pending or processing orders can be cancelled');
  }
  res.json(await applyStatus(order, 'cancelled', 'Cancelled by customer'));
}

async function listOrders(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const filter = {};
  if (req.query.status && TRANSITIONS[req.query.status]) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
  ]);
  res.json({ items, page, pages: Math.ceil(total / limit), total });
}

async function updateOrderStatus(req, res) {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) throw ApiError.notFound('Order not found');
  res.json(await applyStatus(order, req.body.status, req.body.note || `Marked ${req.body.status}`));
}

module.exports = { createOrder, myOrders, getOrder, payOrder, cancelOrder, listOrders, updateOrderStatus };
