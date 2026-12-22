const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

const DAY = 24 * 60 * 60 * 1000;

async function getStats(_req, res) {
  const since = new Date(Date.now() - 13 * DAY);
  since.setUTCHours(0, 0, 0, 0);

  const [users, products, orders, revenueAgg, byStatus, daily, topProducts, lowStock, recentOrders] =
    await Promise.all([
      User.countDocuments(),
      Product.countDocuments(),
      Order.countDocuments(),
      Order.aggregate([{ $match: { isPaid: true } }, { $group: { _id: null, total: { $sum: '$totalPrice' } } }]),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { createdAt: { $gte: since }, status: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$totalPrice' },
            orders: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.product', name: { $first: '$items.name' }, sold: { $sum: '$items.qty' }, revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } } } },
        { $sort: { sold: -1 } },
        { $limit: 5 },
      ]),
      Product.find({ countInStock: { $lte: 5 } }).select('name slug countInStock').sort('countInStock').limit(8).lean(),
      Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(5).lean(),
    ]);

  const dailyMap = new Map(daily.map((d) => [d._id, d]));
  const salesByDay = Array.from({ length: 14 }, (_, i) => {
    const key = new Date(since.getTime() + i * DAY).toISOString().slice(0, 10);
    const d = dailyMap.get(key);
    return { date: key, revenue: Math.round((d?.revenue || 0) * 100) / 100, orders: d?.orders || 0 };
  });

  res.json({
    totals: { users, products, orders, revenue: Math.round((revenueAgg[0]?.total || 0) * 100) / 100 },
    ordersByStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    salesByDay,
    topProducts,
    lowStock,
    recentOrders,
  });
}

async function listUsers(req, res) {
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json(users);
}

async function updateUserRole(req, res) {
  if (req.user._id.equals(req.params.id)) throw ApiError.badRequest('You cannot change your own role');
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  user.role = req.body.role;
  await user.save();
  res.json(user);
}

async function deleteUser(req, res) {
  if (req.user._id.equals(req.params.id)) throw ApiError.badRequest('You cannot delete your own account');
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  await user.deleteOne();
  res.status(204).end();
}

// Delivery partners with their current load, for the admin's "Ship" picker and fleet card.
async function listPartners(_req, res) {
  const partners = await User.find({ role: 'delivery' }).sort({ name: 1 }).lean();
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const rows = await Promise.all(
    partners.map(async (p) => ({
      _id: p._id,
      name: p.name,
      phone: p.phone,
      zone: p.zone,
      serviceCities: p.serviceCities || [],
      active: await Order.countDocuments({ deliveryPartner: p._id, status: 'shipped' }),
      deliveredToday: await Order.countDocuments({ deliveryPartner: p._id, status: 'delivered', deliveredAt: { $gte: since } }),
    }))
  );
  res.json(rows);
}

module.exports = { getStats, listUsers, updateUserRole, deleteUser, listPartners };
