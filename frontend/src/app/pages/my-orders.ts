import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, forkJoin, of } from 'rxjs';
import { OrderService } from '../core/order.service';
import { CatalogService } from '../core/catalog.service';
import { CartService } from '../core/cart.service';
import { ToastService } from '../core/toast.service';
import { Order } from '../core/models';

type Tab = 'all' | 'active' | 'delivered' | 'cancelled';
const DAY = 24 * 60 * 60 * 1000;

@Component({
  selector: 'app-my-orders',
  imports: [CurrencyPipe, DatePipe, RouterLink, FormsModule],
  template: `
    <div class="container page narrow">
      <nav class="crumbs"><a routerLink="/account">My account</a> / Orders</nav>
      <div class="page-head">
        <div>
          <h1>Your orders</h1>
          <span class="muted">Track deliveries, reorder, or cancel before shipping.</span>
        </div>
        <label class="find">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" placeholder="Search your orders" [ngModel]="q()" (ngModelChange)="q.set($event)" aria-label="Search your orders" />
        </label>
      </div>

      <div class="tabs" role="tablist">
        @for (t of tabs; track t.id) {
          <button role="tab" [class.on]="tab() === t.id" [attr.aria-selected]="tab() === t.id" (click)="tab.set(t.id)">
            {{ t.label }} <span>{{ counts()[t.id] }}</span>
          </button>
        }
      </div>

      @if (orders.isLoading() && !orders.value()) {
        @for (i of [1, 2, 3]; track i) { <div class="skeleton card-sk"></div> }
      } @else if (orders.error()) {
        <div class="alert error">Could not load your orders. Please refresh the page.</div>
      } @else if (shown().length) {
        <div class="list">
          @for (o of shown(); track o._id) {
            <article class="order" [class]="o.status">
              <header>
                <div><small>Order placed</small><span>{{ o.createdAt | date: 'd MMM y' }}</span></div>
                <div><small>Total</small><span>{{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
                <div><small>Payment</small><span>{{ o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Card' }}{{ o.isPaid ? ' · Paid' : '' }}</span></div>
                <div class="ref"><small>Order</small><a [routerLink]="['/orders', o._id]">#{{ o._id.slice(-8).toUpperCase() }}</a></div>
              </header>

              <div class="body">
                <div class="state">
                  <div class="headline">
                    <i class="dot"></i>
                    <strong>{{ headline(o) }}</strong>
                  </div>
                  <p class="sub">{{ subline(o) }}</p>
                  @if (o.status !== 'cancelled') {
                    <div class="steps" aria-hidden="true">
                      @for (s of steps; track s; let i = $index) {
                        <i [class.done]="stepIndex(o) >= i"></i>
                      }
                    </div>
                  }

                  <ul class="items">
                    @for (it of o.items.slice(0, 3); track it.product) {
                      <li>
                        <img [src]="it.image" alt="" />
                        <span class="nm">{{ it.name }}</span>
                        <span class="muted">× {{ it.qty }}</span>
                      </li>
                    }
                    @if (o.items.length > 3) { <li class="more">+ {{ o.items.length - 3 }} more items</li> }
                  </ul>
                </div>

                <div class="actions">
                  <a [routerLink]="['/orders', o._id]" class="btn">{{ o.status === 'shipped' || o.status === 'processing' || o.status === 'pending' ? 'Track order' : 'View details' }}</a>
                  @if (o.paymentMethod === 'card' && !o.isPaid && o.status === 'pending') {
                    <a [routerLink]="['/orders', o._id]" class="btn btn-outline">Pay now</a>
                  }
                  @if (o.status === 'delivered' || o.status === 'cancelled') {
                    <button class="btn btn-outline" (click)="buyAgain(o)" [disabled]="busy() === o._id">Buy it again</button>
                  }
                  @if (o.status === 'pending' || o.status === 'processing') {
                    <button class="btn btn-ghost danger" (click)="cancel(o)" [disabled]="busy() === o._id">Cancel order</button>
                  }
                  @if (partnerPhone(o); as tel) {
                    <a class="btn btn-ghost" [href]="'tel:' + tel">📞 Call {{ partnerName(o) }}</a>
                  }
                </div>
              </div>
            </article>
          }
        </div>
      } @else if ((orders.value() ?? []).length) {
        <div class="empty card"><h3>No orders match</h3><p class="muted">Try another tab or search term.</p></div>
      } @else {
        <div class="empty card">
          <div class="big">📦</div>
          <h3>No orders yet</h3>
          <p class="muted">When you place an order you can track it here, all the way to your door.</p>
          <a routerLink="/shop" class="btn">Start shopping</a>
        </div>
      }
    </div>
  `,
  styles: `
    .narrow { max-width: 980px; }
    .crumbs { color: var(--c-muted); font-size: 0.85rem; margin-bottom: 8px; }
    .crumbs a { color: var(--t-violet); }
    .find { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; border: 1px solid var(--c-border); background: var(--c-surface); min-width: 260px; }
    .find:focus-within { border-color: rgb(139 123 255 / 0.6); }
    .find svg { width: 17px; height: 17px; fill: none; stroke: var(--c-muted); stroke-width: 2; }
    .find input { background: none; border: 0; outline: none; color: var(--c-text); font: inherit; flex: 1; min-width: 0; }
    .tabs { display: flex; gap: 6px; margin: 4px 0 18px; flex-wrap: wrap; }
    .tabs button { background: var(--c-surface); border: 1px solid var(--c-border); color: var(--c-text-2); padding: 8px 14px; border-radius: 999px; font: inherit; font-size: 0.88rem; cursor: pointer; }
    .tabs button span { margin-left: 6px; color: var(--c-muted); font-size: 0.78rem; }
    .tabs button.on { background: rgb(139 123 255 / 0.16); border-color: rgb(139 123 255 / 0.5); color: var(--c-strong); }
    .card-sk { height: 220px; border-radius: 20px; margin-bottom: 14px; }
    .list { display: flex; flex-direction: column; gap: 14px; }
    .order { border: 1px solid var(--c-border); border-radius: 20px; background: var(--c-surface); overflow: hidden; --tone: var(--c-primary); }
    .order.delivered { --tone: var(--c-success); }
    .order.shipped { --tone: #22d3ee; }
    .order.cancelled { --tone: #8a8aa0; }
    .order.pending { --tone: #fbbf24; }
    .order header { display: flex; gap: 28px; flex-wrap: wrap; padding: 12px 18px; background: rgb(var(--ink) / 0.03); border-bottom: 1px solid var(--c-border); }
    .order header div { display: flex; flex-direction: column; }
    .order header small { color: var(--c-muted); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; }
    .order header span, .order header a { font-size: 0.9rem; font-weight: 600; }
    .order header .ref { margin-left: auto; text-align: right; }
    .order header a { color: var(--t-violet); }
    .body { display: grid; grid-template-columns: 1fr 210px; gap: 20px; padding: 18px; }
    .headline { display: flex; align-items: center; gap: 10px; font-size: 1.08rem; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--tone); box-shadow: 0 0 12px var(--tone); }
    .sub { color: var(--c-text-2); margin: 4px 0 10px 20px; font-size: 0.9rem; }
    .steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 0 0 14px 20px; max-width: 360px; }
    .steps i { height: 4px; border-radius: 4px; background: rgb(var(--ink) / 0.1); }
    .steps i.done { background: var(--tone); }
    .items { list-style: none; margin: 0 0 0 20px; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .items li { display: flex; align-items: center; gap: 12px; font-size: 0.9rem; }
    .items img { width: 46px; height: 46px; object-fit: contain; border-radius: 10px; background: #fff; padding: 3px; }
    .items .nm { font-weight: 500; }
    .items .more { color: var(--c-muted); padding-left: 58px; }
    .actions { display: flex; flex-direction: column; gap: 8px; }
    .actions .btn { width: 100%; justify-content: center; }
    .danger { color: var(--t-red) !important; }
    .empty { text-align: center; padding: 48px 24px; }
    .big { font-size: 2.6rem; }
    @media (max-width: 720px) {
      .body { grid-template-columns: 1fr; }
      .order header { gap: 16px; }
      .order header .ref { margin-left: 0; text-align: left; }
      .find { min-width: 0; width: 100%; }
    }
  `,
})
export class MyOrdersPage {
  private service = inject(OrderService);
  private catalog = inject(CatalogService);
  private cart = inject(CartService);
  private toast = inject(ToastService);

  protected orders = rxResource({ stream: () => this.service.mine() });
  protected tab = signal<Tab>('all');
  protected q = signal('');
  protected busy = signal<string | null>(null);
  protected steps = ['pending', 'processing', 'shipped', 'delivered'];
  protected tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'In progress' },
    { id: 'delivered', label: 'Delivered' },
    { id: 'cancelled', label: 'Cancelled' },
  ];

  private inTab(o: Order, t: Tab) {
    if (t === 'all') return true;
    if (t === 'active') return o.status === 'pending' || o.status === 'processing' || o.status === 'shipped';
    return o.status === t;
  }

  protected counts = computed(() => {
    const all = this.orders.value() ?? [];
    return Object.fromEntries(this.tabs.map((t) => [t.id, all.filter((o) => this.inTab(o, t.id)).length])) as Record<Tab, number>;
  });

  protected shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return (this.orders.value() ?? []).filter(
      (o) =>
        this.inTab(o, this.tab()) &&
        (!q || o._id.slice(-8).toLowerCase().includes(q.replace('#', '')) || o.items.some((i) => i.name.toLowerCase().includes(q)))
    );
  });

  protected stepIndex(o: Order) {
    return this.steps.indexOf(o.status);
  }

  private shippedAt(o: Order) {
    return [...o.statusHistory].reverse().find((h) => h.status === 'shipped')?.at;
  }

  protected partnerName(o: Order) {
    return o.deliveryPartner && typeof o.deliveryPartner === 'object' ? o.deliveryPartner.name.split(' ')[0] : null;
  }

  protected partnerPhone(o: Order) {
    return o.status === 'shipped' && o.deliveryPartner && typeof o.deliveryPartner === 'object' ? o.deliveryPartner.phone?.replace(/\s/g, '') : null;
  }

  private fmt(d: Date | string) {
    return new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  protected headline(o: Order) {
    switch (o.status) {
      case 'pending':
        return o.paymentMethod === 'card' ? 'Waiting for payment' : 'Order placed';
      case 'processing':
        return `Arriving by ${this.fmt(new Date(new Date(o.createdAt).getTime() + 4 * DAY))}`;
      case 'shipped': {
        const at = this.shippedAt(o);
        return `Out for delivery · arriving by ${this.fmt(new Date(new Date(at ?? o.createdAt).getTime() + 2 * DAY))}`;
      }
      case 'delivered':
        return `Delivered ${this.fmt(o.deliveredAt ?? o.createdAt)}`;
      default:
        return 'Cancelled';
    }
  }

  protected subline(o: Order) {
    const tries = o.deliveryAttempts?.length ?? 0;
    switch (o.status) {
      case 'pending':
        return o.paymentMethod === 'card' ? 'Complete the card payment to confirm this order.' : 'We have your order and will start packing shortly.';
      case 'processing':
        return 'Being packed at our warehouse. You can still cancel it.';
      case 'shipped':
        return (
          (this.partnerName(o) ? `${this.partnerName(o)} from ShopCloud Delivery has your parcel.` : 'Your parcel is with our delivery partner.') +
          (tries ? ` ${tries} delivery attempt${tries > 1 ? 's' : ''} missed: ${o.deliveryAttempts![tries - 1].reason.toLowerCase()}.` : '') +
          (o.paymentMethod === 'cod' && !o.isPaid ? ` Keep ₹${Math.round(o.totalPrice).toLocaleString('en-IN')} ready.` : '')
        );
      case 'delivered':
        return this.partnerName(o) ? `Handed over by ${this.partnerName(o)}. Enjoy your purchase!` : 'Enjoy your purchase!';
      default:
        return [...o.statusHistory].reverse().find((h) => h.status === 'cancelled')?.note ?? 'This order was cancelled and the stock released.';
    }
  }

  protected async cancel(o: Order) {
    if (!confirm(`Cancel order #${o._id.slice(-8).toUpperCase()}? This can't be undone.`)) return;
    this.busy.set(o._id);
    try {
      const updated = await firstValueFrom(this.service.cancel(o._id));
      this.orders.update((list) => list?.map((x) => (x._id === o._id ? { ...x, ...updated, deliveryPartner: x.deliveryPartner } : x)));
      this.toast.success('Order cancelled. Any payment will be refunded.');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(null);
    }
  }

  /** Adds every item that is still on sale back to the cart, with the same quantities. */
  protected async buyAgain(o: Order) {
    this.busy.set(o._id);
    try {
      const products = await firstValueFrom(forkJoin(o.items.map((i) => this.catalog.product(i.product).pipe(catchError(() => of(null))))));
      let added = 0;
      for (const [i, p] of products.entries()) {
        if (!p || p.countInStock === 0) continue;
        await this.cart.add(p, Math.min(o.items[i].qty, p.countInStock));
        added++;
      }
      if (added) this.toast.success(`${added} item${added > 1 ? 's' : ''} added to your cart`);
      else this.toast.error('These items are out of stock right now');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(null);
    }
  }
}
