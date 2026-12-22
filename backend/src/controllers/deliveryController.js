const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');
const { applyStatus } = require('./orderController');

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

async function loadAssigned(req) {
  const order = await Order.findOne({ _id: req.params.id, deliveryPartner: req.user._id }).populate('user', 'name email');
  if (!order) throw ApiError.notFound('This delivery is not assigned to you');
  return order;
}

// GET /api/delivery/orders?scope=active|done
// The partner's run sheet plus the numbers for the top of their app.
async function listDeliveries(req, res) {
  const me = req.user._id;
  const scope = req.query.scope === 'done' ? 'done' : 'active';
  const today = startOfToday();

  const [items, active, deliveredToday] = await Promise.all([
    scope === 'active'
      ? Order.find({ deliveryPartner: me, status: 'shipped' }).populate('user', 'name email').sort({ createdAt: 1 }).lean()
      : Order.find({ deliveryPartner: me, status: 'delivered' }).populate('user', 'name email').sort({ deliveredAt: -1 }).limit(50).lean(),
    Order.find({ deliveryPartner: me, status: 'shipped' }).select('paymentMethod isPaid totalPrice').lean(),
    Order.find({ deliveryPartner: me, status: 'delivered', deliveredAt: { $gte: today } }).select('paymentMethod totalPrice').lean(),
  ]);

  const deliveredTotal = await Order.countDocuments({ deliveryPartner: me, status: 'delivered' });
  res.json({
    items,
    summary: {
      toDeliver: active.length,
      codToCollect: active.filter((o) => o.paymentMethod === 'cod' && !o.isPaid).reduce((s, o) => s + o.totalPrice, 0),
      deliveredToday: deliveredToday.length,
      cashCollectedToday: deliveredToday.filter((o) => o.paymentMethod === 'cod').reduce((s, o) => s + o.totalPrice, 0),
      deliveredTotal,
    },
  });
}

// POST /api/delivery/orders/:id/deliver
async function markDelivered(req, res) {
  const order = await loadAssigned(req);
  if (order.status !== 'shipped') throw ApiError.badRequest(`This order is ${order.status}, not out for delivery`);
  const cod = order.paymentMethod === 'cod' && !order.isPaid;
  if (cod && req.body.cashCollected !== true) {
    throw ApiError.badRequest('Confirm that you collected the cash before marking a cash-on-delivery order delivered');
  }
  const note = `Delivered by ${req.user.name}${cod ? ' · cash collected' : ''}`;
  res.json(await applyStatus(order, 'delivered', note));
}

// POST /api/delivery/orders/:id/attempt — the parcel stays with the partner for another try.
async function failedAttempt(req, res) {
  const order = await loadAssigned(req);
  if (order.status !== 'shipped') throw ApiError.badRequest(`This order is ${order.status}, not out for delivery`);
  order.deliveryAttempts.push({ reason: req.body.reason });
  order.statusHistory.push({ status: 'shipped', note: `Delivery attempt failed: ${req.body.reason}. We'll try again.` });
  await order.save();
  res.json(order);
}

module.exports = { listDeliveries, markDelivered, failedAttempt };
