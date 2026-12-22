import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { OrderService } from '../core/order.service';
import { WishlistService } from '../core/wishlist.service';
import { CartService } from '../core/cart.service';
import { Order } from '../core/models';

@Component({
  selector: 'app-account',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="container page narrow">
      @if (auth.user(); as u) {
        <section class="me">
          <span class="avatar">{{ initials(u.name) }}</span>
          <div>
            <h1>Hi, {{ u.name.split(' ')[0] }}</h1>
            <span class="muted">{{ u.email }} · Member since {{ u.createdAt | date: 'MMMM y' }}</span>
          </div>
        </section>

        <section class="tiles">
          <a routerLink="/account/orders" class="tile">
            <span class="ico">📦</span>
            <strong>Orders</strong>
            <span class="muted">{{ orderCount() }} placed · {{ active().length }} on the way</span>
          </a>
          <a routerLink="/account/wishlist" class="tile">
            <span class="ico">♡</span>
            <strong>Wishlist</strong>
            <span class="muted">{{ wishlist.count() }} saved {{ wishlist.count() === 1 ? 'item' : 'items' }}</span>
          </a>
          <a routerLink="/cart" class="tile">
            <span class="ico">🛒</span>
            <strong>Cart</strong>
            <span class="muted">{{ cart.count() }} {{ cart.count() === 1 ? 'item' : 'items' }} waiting</span>
          </a>
          <a routerLink="/account/profile" class="tile">
            <span class="ico">👤</span>
            <strong>Login &amp; security</strong>
            <span class="muted">Name, email, password</span>
          </a>
        </section>

        <div class="cols">
          <section class="card">
            <div class="head"><h3>On the way</h3><a routerLink="/account/orders">All orders →</a></div>
            @for (o of active(); track o._id) {
              <a class="mini" [routerLink]="['/orders', o._id]">
                <img [src]="o.items[0].image" alt="" />
                <span class="grow">
                  <strong>{{ o.items[0].name }}@if (o.items.length > 1) {<span class="muted"> + {{ o.items.length - 1 }}</span>}</strong>
                  <small>{{ label(o) }}</small>
                </span>
                <span class="go">Track →</span>
              </a>
            } @empty {
              <p class="muted">Nothing on the way right now.</p>
              <a routerLink="/shop" class="btn btn-outline btn-sm">Continue shopping</a>
            }
          </section>

          <section class="card">
            <div class="head"><h3>Delivery address</h3><a routerLink="/account/profile">Edit →</a></div>
            @if (u.shippingAddress?.address) {
              <address>
                <strong>{{ u.shippingAddress!.fullName }}</strong><br />
                {{ u.shippingAddress!.address }}<br />
                {{ u.shippingAddress!.city }} {{ u.shippingAddress!.postalCode }}, {{ u.shippingAddress!.country }}<br />
                📞 {{ u.shippingAddress!.phone }}
              </address>
              <p class="muted small">Used by default at checkout. You can change it per order.</p>
            } @else {
              <p class="muted">No saved address yet. Add one to check out faster.</p>
              <a routerLink="/account/profile" class="btn btn-outline btn-sm">Add address</a>
            }
          </section>
        </div>

        <section class="card help">
          <h3>Need help with something?</h3>
          <div class="faq">
            <div><strong>Where is my order?</strong><span class="muted">Open the order to see its live status and your delivery partner's number.</span></div>
            <div><strong>Cancel an order</strong><span class="muted">Possible until it ships, from Orders. Card payments are refunded in full.</span></div>
            <div><strong>Cash on delivery</strong><span class="muted">Pay the delivery partner in cash. The amount is shown on the order.</span></div>
            <div><strong>Contact us</strong><span class="muted">support&#64;shopcloud.test, 9am–9pm, every day.</span></div>
          </div>
        </section>

        <button class="btn btn-ghost logout" (click)="auth.logout()">Log out</button>
      }
    </div>
  `,
  styles: `
    .narrow { max-width: 980px; }
    .me { display: flex; align-items: center; gap: 18px; margin-bottom: 26px; }
    .me h1 { margin: 0 0 2px; }
    .avatar { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: 1.3rem;
      background: linear-gradient(135deg, #3b2f86, #145f73); border: 1px solid rgb(var(--ink) / 0.18); flex-shrink: 0; }
    .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
    .tile { display: flex; flex-direction: column; gap: 4px; padding: 18px; border-radius: 18px; border: 1px solid var(--c-border); background: var(--c-surface);
      color: var(--c-text); transition: border-color 0.25s, transform 0.25s var(--ease); }
    .tile:hover { border-color: rgb(139 123 255 / 0.5); transform: translateY(-3px); }
    .tile .ico { font-size: 1.5rem; margin-bottom: 6px; }
    .tile .muted { font-size: 0.84rem; }
    .cols { display: grid; grid-template-columns: 1.3fr 1fr; gap: 16px; margin-bottom: 16px; }
    .card h3 { margin: 0; font-size: 1.05rem; }
    .head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 12px; }
    .head a { color: var(--t-violet); font-size: 0.86rem; }
    .mini { display: flex; align-items: center; gap: 12px; padding: 10px; margin: 0 -10px; border-radius: 12px; color: var(--c-text); }
    .mini:hover { background: rgb(var(--ink) / 0.04); }
    .mini img { width: 48px; height: 48px; object-fit: contain; border-radius: 10px; background: #fff; padding: 3px; }
    .mini .grow { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .mini strong { font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mini small { color: var(--c-text-2); }
    .go { color: var(--t-violet); font-size: 0.84rem; white-space: nowrap; }
    address { font-style: normal; line-height: 1.6; margin-bottom: 8px; }
    .help h3 { margin-bottom: 14px; }
    .faq { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 24px; }
    .faq div { display: flex; flex-direction: column; gap: 2px; font-size: 0.9rem; }
    .logout { margin-top: 18px; }
    @media (max-width: 820px) {
      .tiles { grid-template-columns: 1fr 1fr; }
      .cols, .faq { grid-template-columns: 1fr; }
    }
  `,
})
export class AccountPage {
  protected auth = inject(AuthService);
  protected wishlist = inject(WishlistService);
  protected cart = inject(CartService);

  private orders = toSignal(inject(OrderService).mine().pipe(catchError(() => of([] as Order[]))));
  protected orderCount = computed(() => this.orders()?.length ?? 0);
  protected active = computed(() => (this.orders() ?? []).filter((o) => ['pending', 'processing', 'shipped'].includes(o.status)).slice(0, 4));

  protected initials(name: string) {
    return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  }

  protected label(o: Order) {
    const who = o.deliveryPartner && typeof o.deliveryPartner === 'object' ? o.deliveryPartner.name.split(' ')[0] : null;
    if (o.status === 'shipped') return who ? `Out for delivery with ${who}` : 'Out for delivery';
    if (o.status === 'processing') return 'Being packed';
    return o.paymentMethod === 'card' && !o.isPaid ? 'Waiting for payment' : 'Order placed';
  }
}
