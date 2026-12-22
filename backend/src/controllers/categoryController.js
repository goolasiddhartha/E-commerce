const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

async function listCategories(_req, res) {
  const [categories, counts] = await Promise.all([
    Category.find().sort('name').lean(),
    Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  res.json(categories.map((c) => ({ ...c, productCount: countMap.get(String(c._id)) || 0 })));
}

async function createCategory(req, res) {
  const category = await Category.create(req.body);
  res.status(201).json(category);
}

async function updateCategory(req, res) {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  Object.assign(category, req.body);
  await category.save();
  res.json(category);
}

async function deleteCategory(req, res) {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  if (await Product.exists({ category: category._id })) {
    throw ApiError.conflict('Cannot delete a category that still has products');
  }
  await category.deleteOne();
  res.status(204).end();
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };
