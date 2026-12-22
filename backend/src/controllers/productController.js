const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Cart = require('../models/Cart');
const ApiError = require('../utils/ApiError');

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { rating: -1, numReviews: -1 },
  name: { name: 1 },
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isAdmin = (req) => req.user?.role === 'admin';

async function listProducts(req, res) {
  const { q, category, minPrice, maxPrice, sort, featured, inStock, all } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));

  const filter = {};
  if (!(all === 'true' && isAdmin(req))) filter.isActive = true;

  if (q && String(q).trim()) {
    const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
    filter.$or = [{ name: rx }, { brand: rx }, { description: rx }];
  }

  if (category) {
    const cat = mongoose.isValidObjectId(category)
      ? await Category.findById(category).lean()
      : await Category.findOne({ slug: String(category) }).lean();
    if (!cat) return res.json({ items: [], page, pages: 0, total: 0 });
    filter.category = cat._id;
  }

  const min = parseFloat(minPrice);
  const max = parseFloat(maxPrice);
  if (!Number.isNaN(min) || !Number.isNaN(max)) {
    filter.price = {};
    if (!Number.isNaN(min)) filter.price.$gte = min;
    if (!Number.isNaN(max)) filter.price.$lte = max;
  }
  if (featured === 'true') filter.featured = true;
  if (inStock === 'true') filter.countInStock = { $gt: 0 };

  const [items, total] = await Promise.all([
    Product.find(filter)
      .select('-reviews')
      .populate('category', 'name slug')
      .sort({ ...(SORTS[sort] || SORTS.newest), _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({ items, page, pages: Math.ceil(total / limit), total });
}

async function getProduct(req, res) {
  const { idOrSlug } = req.params;
  const query = mongoose.isValidObjectId(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  const product = await Product.findOne(query).populate('category', 'name slug').lean();
  if (!product || (!product.isActive && !isAdmin(req))) throw ApiError.notFound('Product not found');
  product.reviews.sort((a, b) => b.createdAt - a.createdAt);
  res.json(product);
}

async function ensureCategory(id) {
  if (id && !(await Category.exists({ _id: id }))) throw ApiError.badRequest('Category does not exist');
}

async function createProduct(req, res) {
  await ensureCategory(req.body.category);
  const product = await Product.create(req.body);
  res.status(201).json(product);
}

async function updateProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  await ensureCategory(req.body.category);
  Object.assign(product, req.body);
  await product.save();
  res.json(product);
}

async function deleteProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  await product.deleteOne();
  await Cart.updateMany({}, { $pull: { items: { product: product._id } } });
  res.status(204).end();
}

async function addReview(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product || !product.isActive) throw ApiError.notFound('Product not found');

  const existing = product.reviews.find((r) => r.user.equals(req.user._id));
  if (existing) {
    existing.rating = req.body.rating;
    existing.comment = req.body.comment;
  } else {
    product.reviews.push({ user: req.user._id, name: req.user.name, ...req.body });
  }
  product.recalcRating();
  await product.save();
  res.status(existing ? 200 : 201).json({ rating: product.rating, numReviews: product.numReviews, reviews: product.reviews });
}

async function deleteReview(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  const review = product.reviews.id(req.params.reviewId);
  if (!review) throw ApiError.notFound('Review not found');
  if (!review.user.equals(req.user._id) && !isAdmin(req)) throw ApiError.forbidden();
  review.deleteOne();
  product.recalcRating();
  await product.save();
  res.status(204).end();
}

module.exports = { listProducts, getProduct, createProduct, updateProduct, deleteProduct, addReview, deleteReview };
