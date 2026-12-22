const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const trimmed = (max) => z.string().trim().min(1).max(max);

const address = z.object({
  fullName: trimmed(80),
  address: trimmed(200),
  city: trimmed(80),
  postalCode: trimmed(20),
  country: trimmed(80),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{5,19}$/, 'Invalid phone number'),
});

const register = z.object({
  name: trimmed(80),
  email: z.email('Invalid email').trim().toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const login = z.object({
  email: z.email('Invalid email').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const updateProfile = z
  .object({
    name: trimmed(80).optional(),
    email: z.email('Invalid email').trim().toLowerCase().optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(6, 'Password must be at least 6 characters').max(128).optional(),
    shippingAddress: address.optional(),
  })
  .refine((d) => !d.newPassword || d.currentPassword, {
    message: 'Current password is required to set a new password',
    path: ['currentPassword'],
  });

const category = z.object({
  name: trimmed(60),
  description: z.string().trim().max(300).optional().default(''),
  image: z.string().trim().max(500).optional(),
});

const product = z.object({
  name: trimmed(120),
  description: trimmed(5000),
  brand: z.string().trim().max(60).optional().default(''),
  category: objectId,
  price: z.number().min(0),
  compareAtPrice: z.number().min(0).nullable().optional(),
  images: z.array(z.string().trim().max(500)).max(8).optional().default([]),
  countInStock: z.number().int().min(0),
  featured: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

const review = z.object({
  rating: z.number().int().min(1).max(5),
  comment: trimmed(1000),
});

const cartAdd = z.object({ productId: objectId, qty: z.number().int().min(1).max(99).default(1) });
const cartUpdate = z.object({ qty: z.number().int().min(1).max(99) });
const cartMerge = z.object({ items: z.array(cartAdd).max(100) });

const createOrder = z.object({
  shippingAddress: address,
  paymentMethod: z.enum(['card', 'cod']),
});

const orderStatus = z.object({
  status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled']),
  note: z.string().trim().max(300).optional(),
});

const userRole = z.object({ role: z.enum(['customer', 'admin', 'delivery']) });

const orderStatusWithPartner = orderStatus.extend({ deliveryPartner: objectId.optional() });

const deliver = z.object({ cashCollected: z.boolean().optional() });

const DELIVERY_FAIL_REASONS = ['Customer not available', 'Address not found', 'Customer asked to reschedule', 'Customer refused the order'];
const deliveryAttempt = z.object({ reason: z.enum(DELIVERY_FAIL_REASONS) });

module.exports = {
  register,
  login,
  updateProfile,
  category,
  product,
  productUpdate: product.partial(),
  review,
  cartAdd,
  cartUpdate,
  cartMerge,
  createOrder,
  orderStatus: orderStatusWithPartner,
  userRole,
  deliver,
  deliveryAttempt,
  DELIVERY_FAIL_REASONS,
};
