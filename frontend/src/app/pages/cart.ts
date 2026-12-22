import { Component, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../core/cart.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-cart',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <div class="container page">
      <div class="page-head"><h1>Your cart</h1></div>

      @if (cart.cart(); as c) {
        @if (c.items.length) {
          <div class="layout">
            <div class="card items">
              @for (item of c.items; track item.product._id) {
                <div class="line">
                  <a [routerLink]="['/product', item.product.slug]" class="img">
                    @if (item.product.image) {
                      <img [src]="item.product.image" [alt]="item.product.name" />
                    }
                  </a>
                  <div class="grow">
                    <a [routerLink]="['/product', item.product.slug]" class="name">{{ item.product.name }}</a>
                    <div class="muted small">{{ item.product.price | currency: 'INR' : 'symbol' : '1.0-0' }} each</div>
                    @if (item.product.countInStock <= 5) {
                      <div class="small warn">Only {{ item.product.countInStock }} in stock</div>
                    }
                  </div>
                  <div class="qty">
                    <button (click)="setQty(item.product._id, item.qty - 1)" [disabled]="item.qty <= 1 || cart.loading()" aria-label="Decrease">−</button>
                    <span>{{ item.qty }}</span>
                    <button (click)="setQty(item.product._id, item.qty + 1)" [disabled]="item.qty >= item.product.countInStock || cart.loading()" aria-label="Increase">+</button>
                  </div>
                  <div class="line-total">{{ item.product.price * item.qty | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
                  <button class="btn btn-ghost btn-sm" (click)="remove(item.product._id)" [disabled]="cart.loading()" aria-label="Remove item">✕</button>
                </div>
              }
              <div class="row-between mt">
                <a routerLink="/shop">← Continue shopping</a>
                <button class="btn btn-ghost btn-sm" (click)="clear()">Clear cart</button>
              </div>
            </div>

            <aside class="card summary">
              <h3>Order summary</h3>
              <div class="summary-line"><span>Items ({{ c.itemCount }})</span><span>{{ c.itemsPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
              @if (auth.isLoggedIn()) {
                <div class="summary-line"><span>Shipping</span><span>{{ c.shippingPrice ? (c.shippingPrice | currency: 'INR' : 'symbol' : '1.0-0') : 'Free' }}</span></div>
                <div class="summary-line"><span>GST (18%)</span><span>{{ c.taxPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
                <div class="summary-line total"><span>Total</span><span>{{ c.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
              } @else {
                <div class="summary-line muted small"><span>Shipping & tax</span><span>Calculated at checkout</span></div>
                <div class="summary-line total"><span>Subtotal</span><span>{{ c.itemsPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
              }
              @if (c.itemsPrice < 999) {
                <p class="small muted">Add {{ 999 - c.itemsPrice | currency: 'INR' : 'symbol' : '1.0-0' }} more for free shipping.</p>
              }
              <button class="btn btn-lg btn-block mt" (click)="checkout()">
                {{ auth.isLoggedIn() ? 'Proceed to checkout' : 'Log in to checkout' }}
              </button>
            </aside>
          </div>
        } @else {
          <div class="empty card">
            <h3>Your cart is empty</h3>
            <p>Looks like you haven't added anything yet.</p>
            <a routerLink="/shop" class="btn">Start shopping</a>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 1fr 340px; gap: 24px; align-items: start; }
    .line { display: flex; align-items: center; gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--c-border); }
    .line:first-child { padding-top: 0; }
    .img { width: 80px; height: 80px; border-radius: 10px; overflow: hidden; background: #fff; border: 1px solid var(--c-border); padding: 4px; flex-shrink: 0; }
    .img img { width: 100%; height: 100%; object-fit: contain; }
    .name { color: var(--c-text); font-weight: 600; }
    .warn { color: var(--c-warning); }
    .line-total { font-weight: 700; min-width: 90px; text-align: right; }
    .summary { position: sticky; top: 86px; }
    @media (max-width: 860px) {
      .layout { grid-template-columns: 1fr; }
      .line { flex-wrap: wrap; }
      .summary { position: static; }
    }
  `,
})
export class CartPage {
  protected cart = inject(CartService);
  protected auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);

  constructor() {
    this.cart.reload().catch(() => {});
  }

  protected async setQty(id: string, qty: number) {
    try {
      await this.cart.setQty(id, qty);
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async remove(id: string) {
    try {
      await this.cart.remove(id);
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async clear() {
    if (!confirm('Remove all items from your cart?')) return;
    try {
      await this.cart.clear();
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected checkout() {
    this.router.navigate(this.auth.isLoggedIn() ? ['/checkout'] : ['/login'], {
      queryParams: this.auth.isLoggedIn() ? {} : { returnUrl: '/checkout' },
    });
  }
}
