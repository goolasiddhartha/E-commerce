const mongoose = require('mongoose');
const slugify = require('../utils/slugify');

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, unique: true },
    description: { type: String, required: true, maxlength: 5000 },
    brand: { type: String, trim: true, default: '' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    images: { type: [String], default: [] },
    countInStock: { type: Number, required: true, min: 0, default: 0 },
    featured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    reviews: { type: [reviewSchema], default: [] },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text', brand: 'text' });
productSchema.index({ category: 1, price: 1 });

productSchema.pre('validate', async function setSlug() {
  if (!this.isModified('name') && this.slug) return;
  const base = slugify(this.name) || 'product';
  let slug = base;
  let n = 1;
  while (await this.constructor.exists({ slug, _id: { $ne: this._id } })) {
    n += 1;
    slug = `${base}-${n}`;
  }
  this.slug = slug;
});

productSchema.methods.recalcRating = function recalcRating() {
  this.numReviews = this.reviews.length;
  this.rating = this.numReviews
    ? Math.round((this.reviews.reduce((s, r) => s + r.rating, 0) / this.numReviews) * 10) / 10
    : 0;
};

module.exports = mongoose.model('Product', productSchema);
