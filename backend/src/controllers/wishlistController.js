const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

const ids = (user) => user.wishlist.map(String);

// GET /api/wishlist: saved products that are still for sale, newest saved first.
async function getWishlist(req, res) {
  const user = await User.findById(req.user._id).populate({
    path: 'wishlist',
    match: { isActive: true },
    select: 'name slug brand price compareAtPrice images countInStock rating numReviews category featured',
    populate: { path: 'category', select: 'name slug' },
  });
  res.json({ items: user.wishlist.filter(Boolean).reverse() });
}

// POST /api/wishlist/:productId
async function addToWishlist(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId)) throw ApiError.notFound('Product not found');
  const product = await Product.exists({ _id: req.params.productId, isActive: true });
  if (!product) throw ApiError.notFound('Product not found');
  const user = await User.findByIdAndUpdate(req.user._id, { $addToSet: { wishlist: product._id } }, { new: true });
  res.status(201).json({ ids: ids(user) });
}

// DELETE /api/wishlist/:productId
async function removeFromWishlist(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId)) throw ApiError.notFound('Product not found');
  const user = await User.findByIdAndUpdate(req.user._id, { $pull: { wishlist: req.params.productId } }, { new: true });
  res.json({ ids: ids(user) });
}

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
