import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { Cart, CartItem, CartProduct, Product } from './models';

const GUEST_KEY = 'shopcloud.guestCart';
const EMPTY: Cart = { items: [], itemCount: 0, itemsPrice: 0, shippingPrice: 0, taxPrice: 0, totalPrice: 0 };

@Injectable({ providedIn: 'root' })
export class CartService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private readonly _cart = signal<Cart>(EMPTY);
  readonly cart = this._cart.asReadonly();
  readonly count = computed(() => this._cart().itemCount);
  readonly loading = signal(false);

  constructor() {
    effect(() => {
      const loggedIn = this.auth.isLoggedIn();
      untracked(() => (loggedIn ? this.syncAfterLogin() : this._cart.set(guestCart(readGuest()))));
    });
  }

  async add(product: Product | CartProduct, qty = 1) {
    const snapshot = toCartProduct(product);
    if (this.auth.isLoggedIn()) {
      await this.request(this.http.post<Cart>('/api/cart/items', { productId: snapshot._id, qty }));
      return;
    }
    const items = readGuest();
    const existing = items.find((i) => i.product._id === snapshot._id);
    if (existing) {
      existing.qty = Math.min(existing.qty + qty, snapshot.countInStock, 99);
      existing.product = snapshot;
    } else {
      items.push({ product: snapshot, qty: Math.min(qty, snapshot.countInStock) });
    }
    this.saveGuest(items);
  }

  async setQty(productId: string, qty: number) {
    if (this.auth.isLoggedIn()) {
      await this.request(this.http.put<Cart>(`/api/cart/items/${productId}`, { qty }));
      return;
    }
    const items = readGuest();
    const item = items.find((i) => i.product._id === productId);
    if (item) item.qty = Math.max(1, Math.min(qty, item.product.countInStock));
    this.saveGuest(items);
  }

  async remove(productId: string) {
    if (this.auth.isLoggedIn()) {
      await this.request(this.http.delete<Cart>(`/api/cart/items/${productId}`));
      return;
    }
    this.saveGuest(readGuest().filter((i) => i.product._id !== productId));
  }

  async clear() {
    if (this.auth.isLoggedIn()) {
      await this.request(this.http.delete<Cart>('/api/cart'));
      return;
    }
    this.saveGuest([]);
  }

  async reload() {
    if (this.auth.isLoggedIn()) await this.request(this.http.get<Cart>('/api/cart'));
  }

  /** Called after an order is placed: the server already emptied the cart. */
  resetLocal() {
    this._cart.set(EMPTY);
  }

  private async syncAfterLogin() {
    const guestItems = readGuest();
    try {
      if (guestItems.length) {
        await this.request(
          this.http.post<Cart>('/api/cart/merge', {
            items: guestItems.map((i) => ({ productId: i.product._id, qty: i.qty })),
          })
        );
        localStorage.removeItem(GUEST_KEY);
      } else {
        await this.reload();
      }
    } catch {
      // Cart sync failures are non-fatal; the interceptor handles expired sessions.
    }
  }

  private async request(obs: Observable<Cart>) {
    this.loading.set(true);
    try {
      this._cart.set(await firstValueFrom(obs));
    } finally {
      this.loading.set(false);
    }
  }

  private saveGuest(items: CartItem[]) {
    localStorage.setItem(GUEST_KEY, JSON.stringify(items));
    this._cart.set(guestCart(items));
  }
}

function readGuest(): CartItem[] {
  try {
    const items = JSON.parse(localStorage.getItem(GUEST_KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

// Guests see the subtotal only; shipping and tax are calculated by the server at checkout.
function guestCart(items: CartItem[]): Cart {
  const itemsPrice = Math.round(items.reduce((s, i) => s + i.product.price * i.qty, 0) * 100) / 100;
  return {
    items,
    itemCount: items.reduce((n, i) => n + i.qty, 0),
    itemsPrice,
    shippingPrice: 0,
    taxPrice: 0,
    totalPrice: itemsPrice,
  };
}

function toCartProduct(p: Product | CartProduct): CartProduct {
  return {
    _id: p._id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    image: 'images' in p ? p.images[0] ?? null : p.image,
    countInStock: p.countInStock,
  };
}
