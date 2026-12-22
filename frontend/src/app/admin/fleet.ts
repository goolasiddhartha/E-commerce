import { Component, computed, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { AdminService } from '../core/order.service';
import { DeliveryPartnerRef, Order } from '../core/models';
import { CountUp } from '../motion/count-up';

/** Admin view of the delivery partners: who covers which cities and what is out on the road. */
@Component({
  selector: 'app-admin-fleet',
  imports: [CurrencyPipe, DatePipe, RouterLink, CountUp],
  template: `
    <div class="page-head">
      <div>
        <span class="eyebrow">Last mile</span>
        <h1>Delivery fleet</h1>
        <span class="muted">Shipped orders go to the partner who covers the customer's city. Partners update deliveries from the ShopCloud Delivery app.</span>
      </div>
    </div>

    <div class="kpis" data-stagger>
      <div class="card kpi"><span class="muted small">🛵 Partners on the road</span><strong><app-count [value]="(partners.value() ?? []).length" /></strong></div>
      <div class="card kpi"><span class="muted small">📦 Out for delivery</span><strong><app-count [value]="active()" /></strong></div>
      <div class="card kpi"><span class="muted small">✅ Delivered today</span><strong><app-count [value]="deliveredToday()" /></strong></div>
      <div class="card kpi"><span class="muted small">💵 Cash to collect</span><strong><app-count [value]="cod()" [currency]="true" /></strong></div>
    </div>

    <div class="partners" data-stagger>
      @for (p of partners.value() ?? []; track p._id) {
        <article class="card partner" data-tilt="4">
          <div class="p-head">
            <span class="avatar">{{ initials(p.name) }}</span>
            <div>
              <strong>{{ p.name }}</strong>
              <div class="muted small">{{ p.zone }}</div><div class="muted small">📞 {{ p.phone }}</div>
            </div>
            <span class="status" [class.busy]="p.active > 0">{{ p.active > 0 ? 'On a run' : 'Available' }}</span>
          </div>
          <div class="load">
            <div><b>{{ p.active }}</b><small>to deliver</small></div>
            <div><b>{{ p.deliveredToday }}</b><small>delivered today</small></div>
          </div>
          <div class="cities">
            @for (c of p.serviceCities; track c) { <span>{{ c }}</span> }
          </div>
        </article>
      } @empty {
        @if (partners.isLoading()) {
          @for (i of [1, 2, 3]; track i) { <div class="skeleton" style="height: 220px"></div> }
        } @else {
          <div class="empty card"><h3>No delivery partners yet</h3><p>Give a user the "Delivery partner" role on the Customers &amp; staff page.</p></div>
        }
      }
    </div>

    <section class="mt" data-reveal>
      <div class="row-between mb"><h3>Out for delivery now</h3><a routerLink="/admin/orders" [queryParams]="{ status: 'shipped' }" class="small">All shipped orders →</a></div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Order</th><th>Customer</th><th>Deliver to</th><th>Partner</th><th>Payment</th><th>Shipped</th></tr></thead>
          <tbody>
            @for (o of shipped.value()?.items ?? []; track o._id) {
              <tr>
                <td><a [routerLink]="['/orders', o._id]">#{{ o._id.slice(-8).toUpperCase() }}</a></td>
                <td>{{ o.shippingAddress.fullName }}</td>
                <td>{{ o.shippingAddress.city }} {{ o.shippingAddress.postalCode }}</td>
                <td>🛵 {{ partner(o)?.name ?? '—' }}</td>
                <td>
                  @if (o.paymentMethod === 'cod' && !o.isPaid) { <span class="badge pending">Collect {{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span> }
                  @else { <span class="badge success">Prepaid</span> }
                </td>
                <td>{{ shippedAt(o) | date: 'd MMM, h:mm a' }}</td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="center muted">Nothing is out for delivery right now.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 22px; }
    .kpi { display: flex; flex-direction: column; gap: 6px; }
    .kpi strong { font-family: var(--font-display); font-size: 1.8rem; font-weight: 600; }
    .partners { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
    .partner { display: flex; flex-direction: column; gap: 16px; }
    .p-head { display: flex; gap: 12px; align-items: center; }
    .avatar { width: 46px; height: 46px; border-radius: 50%; background: linear-gradient(135deg, #22d3ee, #8b7bff); display: grid; place-items: center; font-weight: 700; color: #fff; flex-shrink: 0; }
    .status { margin-left: auto; font-size: 0.72rem; font-weight: 700; padding: 4px 10px; border-radius: 999px; background: rgb(52 211 153 / 0.14); color: var(--t-green); white-space: nowrap; }
    .status.busy { background: rgb(34 211 238 / 0.14); color: var(--t-cyan); }
    .load { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .load div { padding: 12px; border-radius: 14px; background: var(--c-surface); border: 1px solid var(--c-border); }
    .load b { display: block; font-family: var(--font-display); font-size: 1.5rem; }
    .load small { color: var(--c-muted); }
    .cities { display: flex; flex-wrap: wrap; gap: 6px; }
    .cities span { font-size: 0.74rem; padding: 4px 9px; border-radius: 999px; background: rgb(var(--ink) / 0.05); border: 1px solid var(--c-border); color: var(--c-text-2); }
    @media (max-width: 960px) { .kpis { grid-template-columns: 1fr 1fr; } }
  `,
})
export class AdminFleet {
  private admin = inject(AdminService);
  protected partners = rxResource({ stream: () => this.admin.partners() });
  protected shipped = rxResource({ stream: () => this.admin.orders(1, 'shipped') });

  protected active = computed(() => (this.partners.value() ?? []).reduce((s, p) => s + p.active, 0));
  protected deliveredToday = computed(() => (this.partners.value() ?? []).reduce((s, p) => s + p.deliveredToday, 0));
  protected cod = computed(() =>
    (this.shipped.value()?.items ?? []).filter((o) => o.paymentMethod === 'cod' && !o.isPaid).reduce((s, o) => s + o.totalPrice, 0)
  );

  protected partner(o: Order): DeliveryPartnerRef | null {
    return o.deliveryPartner && typeof o.deliveryPartner === 'object' ? o.deliveryPartner : null;
  }

  protected shippedAt(o: Order) {
    return o.statusHistory.find((h) => h.status === 'shipped')?.at ?? null;
  }

  protected initials(name: string) {
    return name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  }
}
