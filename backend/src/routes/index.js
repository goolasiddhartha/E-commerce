const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect, optionalAuth, admin, delivery } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const ApiError = require('../utils/ApiError');

const auth = require('../controllers/authController');
const categories = require('../controllers/categoryController');
const products = require('../controllers/productController');
const cart = require('../controllers/cartController');
const orders = require('../controllers/orderController');
const adminCtl = require('../controllers/adminController');
const deliveryCtl = require('../controllers/deliveryController');
const wishlist = require('../controllers/wishlistController');

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { message: 'Too many attempts, please try again later' },
});

router.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// Auth
router.post('/auth/register', authLimiter, validate(v.register), auth.register);
router.post('/auth/login', authLimiter, validate(v.login), auth.login);
router.get('/auth/me', protect, auth.me);
router.put('/auth/me', protect, validate(v.updateProfile), auth.updateMe);

// Categories
router.get('/categories', categories.listCategories);
router.post('/categories', protect, admin, validate(v.category), categories.createCategory);
router.put('/categories/:id', protect, admin, validate(v.category), categories.updateCategory);
router.delete('/categories/:id', protect, admin, categories.deleteCategory);

// Products
router.get('/products', optionalAuth, products.listProducts);
router.get('/products/:idOrSlug', optionalAuth, products.getProduct);
router.post('/products', protect, admin, validate(v.product), products.createProduct);
router.put('/products/:id', protect, admin, validate(v.productUpdate), products.updateProduct);
router.delete('/products/:id', protect, admin, products.deleteProduct);
router.post('/products/:id/reviews', protect, validate(v.review), products.addReview);
router.delete('/products/:id/reviews/:reviewId', protect, products.deleteReview);

// Cart
router.get('/cart', protect, cart.getCart);
router.post('/cart/items', protect, validate(v.cartAdd), cart.addItem);
router.post('/cart/merge', protect, validate(v.cartMerge), cart.mergeItems);
router.put('/cart/items/:productId', protect, validate(v.cartUpdate), cart.updateItem);
router.delete('/cart/items/:productId', protect, cart.removeItem);
router.delete('/cart', protect, cart.clearCart);

// Wishlist
router.get('/wishlist', protect, wishlist.getWishlist);
router.post('/wishlist/:productId', protect, wishlist.addToWishlist);
router.delete('/wishlist/:productId', protect, wishlist.removeFromWishlist);

// Orders
router.post('/orders', protect, validate(v.createOrder), orders.createOrder);
router.get('/orders/mine', protect, orders.myOrders);
router.get('/orders', protect, admin, orders.listOrders);
router.get('/orders/:id', protect, orders.getOrder);
router.post('/orders/:id/pay', protect, orders.payOrder);
router.post('/orders/:id/cancel', protect, orders.cancelOrder);
router.put('/orders/:id/status', protect, admin, validate(v.orderStatus), orders.updateOrderStatus);

// Admin
router.get('/admin/stats', protect, admin, adminCtl.getStats);
router.get('/admin/users', protect, admin, adminCtl.listUsers);
router.put('/admin/users/:id/role', protect, admin, validate(v.userRole), adminCtl.updateUserRole);
router.delete('/admin/users/:id', protect, admin, adminCtl.deleteUser);

router.get('/admin/delivery-partners', protect, admin, adminCtl.listPartners);

// Delivery partners
router.get('/delivery/orders', protect, delivery, deliveryCtl.listDeliveries);
router.post('/delivery/orders/:id/deliver', protect, delivery, validate(v.deliver), deliveryCtl.markDelivered);
router.post('/delivery/orders/:id/attempt', protect, delivery, validate(v.deliveryAttempt), deliveryCtl.failedAttempt);

// Uploads
router.post('/upload', protect, admin, upload.single('image'), (req, res) => {
  if (!req.file) throw ApiError.badRequest('No image file provided (field name: "image")');
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

module.exports = router;
