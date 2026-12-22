import { Routes } from '@angular/router';
import { adminGuard, authGuard, deliveryGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  // Public landing page. Logged-in users are redirected to their own app by the guest guard.
  { path: '', pathMatch: 'full', canActivate: [guestGuard], title: 'ShopCloud · The latest tech, beautifully priced', loadComponent: () => import('./pages/home').then((m) => m.HomePage) },
  { path: 'shop', canActivate: [authGuard], title: 'Shop · ShopCloud', loadComponent: () => import('./pages/shop').then((m) => m.ShopPage) },
  { path: 'product/:slug', canActivate: [authGuard], title: 'Product · ShopCloud', loadComponent: () => import('./pages/product-detail').then((m) => m.ProductDetailPage) },
  { path: 'cart', canActivate: [authGuard], title: 'Cart · ShopCloud', loadComponent: () => import('./pages/cart').then((m) => m.CartPage) },
  { path: 'checkout', title: 'Checkout · ShopCloud', canActivate: [authGuard], loadComponent: () => import('./pages/checkout').then((m) => m.CheckoutPage) },
  { path: 'orders/:id', title: 'Order · ShopCloud', canActivate: [authGuard], loadComponent: () => import('./pages/order-detail').then((m) => m.OrderDetailPage) },
  { path: 'account', pathMatch: 'full', title: 'My account · ShopCloud', canActivate: [authGuard], loadComponent: () => import('./pages/account').then((m) => m.AccountPage) },
  { path: 'account/wishlist', title: 'Wishlist · ShopCloud', canActivate: [authGuard], loadComponent: () => import('./pages/wishlist').then((m) => m.WishlistPage) },
  { path: 'account/orders', title: 'My orders · ShopCloud', canActivate: [authGuard], loadComponent: () => import('./pages/my-orders').then((m) => m.MyOrdersPage) },
  { path: 'account/profile', title: 'Profile · ShopCloud', canActivate: [authGuard], loadComponent: () => import('./pages/profile').then((m) => m.ProfilePage) },
  { path: 'login', title: 'Log in · ShopCloud', canActivate: [guestGuard], loadComponent: () => import('./pages/auth').then((m) => m.LoginPage) },
  { path: 'register', title: 'Sign up · ShopCloud', canActivate: [guestGuard], loadComponent: () => import('./pages/auth').then((m) => m.RegisterPage) },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', title: 'Dashboard · Admin', loadComponent: () => import('./admin/dashboard').then((m) => m.AdminDashboard) },
      { path: 'products', title: 'Products · Admin', loadComponent: () => import('./admin/products').then((m) => m.AdminProducts) },
      { path: 'products/new', title: 'New product · Admin', loadComponent: () => import('./admin/product-form').then((m) => m.AdminProductForm) },
      { path: 'products/:id', title: 'Edit product · Admin', loadComponent: () => import('./admin/product-form').then((m) => m.AdminProductForm) },
      { path: 'categories', title: 'Categories · Admin', loadComponent: () => import('./admin/categories').then((m) => m.AdminCategories) },
      { path: 'orders', title: 'Orders · Admin', loadComponent: () => import('./admin/orders').then((m) => m.AdminOrders) },
      { path: 'users', title: 'Users · Admin', loadComponent: () => import('./admin/users').then((m) => m.AdminUsers) },
      { path: 'fleet', title: 'Delivery fleet · Admin', loadComponent: () => import('./admin/fleet').then((m) => m.AdminFleet) },
    ],
  },
  {
    path: 'delivery',
    canActivate: [deliveryGuard],
    title: 'Deliveries · ShopCloud Delivery',
    loadComponent: () => import('./delivery/delivery-app').then((m) => m.DeliveryApp),
  },
  { path: '**', title: 'Not found · ShopCloud', loadComponent: () => import('./pages/not-found').then((m) => m.NotFoundPage) },
];
