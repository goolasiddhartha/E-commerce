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
            <div class="card items" data-reveal>
              <div class="ship" [class.free]="c.itemsPrice >= 999">
                <div class="small">
                  @if (c.itemsPrice >= 999) { 🎉 You've unlocked <strong>free shipping</strong> }
                  @else { Add <strong>{{ 999 - c.itemsPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</strong> more for free shipping }
                </div>
                <div class="ship-bar"><i [style.width.%]="shipPct(c.itemsPrice)"></i></div>
              </div>
              @for (item of c.items; track item.product._id) {
                <div class="line" animate.leave="leaving">
                  <a [routerLink]="['/product', item.product.slug]" class="img photo">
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

            <aside class="card summary" data-reveal="1">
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
              <button class="btn btn-lg btn-block mt" (click)="checkout()" data-magnetic="0.12">
                {{ auth.isLoggedIn() ? 'Proceed to checkout' : 'Log in to checkout' }}
              </button>
            </aside>
          </div>
        } @else {
          <div class="empty card">
            <div class="bag" aria-hidden="true">🛍️</div>
            <h3>Your cart is empty</h3>
            <p>Looks like you haven't added anything yet.</p>
            <a routerLink="/shop" class="btn">Start shopping</a>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 1fr 360px; gap: 24px; align-items: start; }
    .ship { padding: 14px 16px; margin-bottom: 8px; border-radius: 16px; background: var(--c-surface); border: 1px solid var(--c-border); }
    .ship.free { border-color: rgb(52 211 153 / 0.35); background: var(--c-success-50); }
    .ship-bar { height: 6px; border-radius: 6px; margin-top: 10px; background: rgb(var(--ink) / 0.08); overflow: hidden; }
    .ship-bar i { display: block; height: 100%; border-radius: 6px; background: var(--grad); transition: width 0.9s var(--ease); }
    .ship.free .ship-bar i { background: linear-gradient(90deg, #10b981, #22d3ee); }
    .line { display: flex; align-items: center; gap: 16px; padding: 16px 0; border-bottom: 1px solid var(--c-border); animation: line-in 0.6s var(--ease) both; }
    .line:last-of-type { border-bottom: 0; }
    @keyframes line-in { from { opacity: 0; transform: translateX(-16px); } }
    .line.leaving { animation: line-out 0.45s var(--ease) forwards; }
    @keyframes line-out { to { opacity: 0; transform: translateX(40px); height: 0; padding: 0; margin: 0; } }
    .img { width: 86px; height: 86px; border-radius: 16px; overflow: hidden; padding: 6px; flex-shrink: 0; transition: transform 0.5s var(--ease); }
    .img:hover { transform: scale(1.05) rotate(-2deg); }
    .img img { width: 100%; height: 100%; object-fit: contain; }
    .name { color: var(--c-text); font-weight: 600; }
    .warn { color: var(--c-warning); }
    .line-total { font-family: var(--font-display); font-weight: 650; min-width: 100px; text-align: right; }
    .summary { position: sticky; top: 130px; }
    .bag { font-size: 4rem; animation: float 3s ease-in-out infinite; margin-bottom: 8px; }
    @keyframes float { 50% { transform: translateY(-10px) rotate(-6deg); } }
    @media (max-width: 860px) {
      .layout { grid-template-columns: 1fr; }
      .line { flex-wrap: wrap; }
      .summary { position: static; }
    }
  `,
})
export class CartPage {
  protected shipPct(items: number) {
    return Math.min(100, (items / 999) * 100);
  }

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
