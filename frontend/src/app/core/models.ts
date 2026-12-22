export type Role = 'customer' | 'admin' | 'delivery';
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentMethod = 'card' | 'cod';

export interface Address {
  fullName: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string;
  zone?: string;
  serviceCities?: string[];
  shippingAddress?: Address;
  createdAt: string;
}

export type DeliveryPartnerRef = Pick<User, '_id' | 'name' | 'phone' | 'zone'>;

export interface DeliveryPartner extends DeliveryPartnerRef {
  serviceCities: string[];
  active: number;
  deliveredToday: number;
}

export interface DeliveryRun {
  items: Order[];
  summary: { toDeliver: number; codToCollect: number; deliveredToday: number; cashCollectedToday: number; deliveredTotal: number };
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  productCount?: number;
}

export interface Review {
  _id: string;
  user: string;
  name: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: Pick<Category, '_id' | 'name' | 'slug'>;
  price: number;
  compareAtPrice?: number | null;
  images: string[];
  countInStock: number;
  featured: boolean;
  isActive: boolean;
  rating: number;
  numReviews: number;
  reviews?: Review[];
  createdAt: string;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pages: number;
  total: number;
}

export interface ProductQuery {
  q?: string;
  category?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  sort?: string;
  page?: number;
  limit?: number;
  featured?: boolean;
  inStock?: boolean;
  all?: boolean;
}

export interface CartProduct {
  _id: string;
  name: string;
  slug: string;
  price: number;
  image: string | null;
  countInStock: number;
}

export interface CartItem {
  product: CartProduct;
  qty: number;
}

export interface Cart {
  items: CartItem[];
  itemCount: number;
  itemsPrice: number;
  shippingPrice: number;
  taxPrice: number;
  totalPrice: number;
}

export interface OrderItem {
  product: string;
  name: string;
  image?: string;
  price: number;
  qty: number;
}

export interface Order {
  _id: string;
  user: string | Pick<User, '_id' | 'name' | 'email'> | null;
  items: OrderItem[];
  shippingAddress: Address;
  paymentMethod: PaymentMethod;
  paymentResult?: { id: string; status: string };
  itemsPrice: number;
  shippingPrice: number;
  taxPrice: number;
  totalPrice: number;
  isPaid: boolean;
  paidAt?: string;
  status: OrderStatus;
  deliveredAt?: string;
  deliveryPartner?: DeliveryPartnerRef | string | null;
  deliveryAttempts?: { at: string; reason: string }[];
  statusHistory: { status: OrderStatus; at: string; note?: string }[];
  createdAt: string;
}

export interface AdminStats {
  totals: { users: number; products: number; orders: number; revenue: number };
  ordersByStatus: Partial<Record<OrderStatus, number>>;
  salesByDay: { date: string; revenue: number; orders: number }[];
  topProducts: { _id: string; name: string; sold: number; revenue: number }[];
  lowStock: Pick<Product, '_id' | 'name' | 'slug' | 'countInStock'>[];
  recentOrders: Order[];
}

export interface ApiErrorBody {
  message: string;
  details?: { field: string; message: string }[];
}
