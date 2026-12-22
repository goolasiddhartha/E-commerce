import { Component, computed, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { AdminService } from '../core/order.service';
import { Order, OrderStatus } from '../core/models';
import { CountUp } from '../motion/count-up';

const STATUS_ORDER: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

@Component({
  selector: 'app-admin-dashboard',
  imports: [CurrencyPipe, DatePipe, RouterLink, CountUp],
  template: `
    <div class="page-head"><div><span class="eyebrow">Live store overview</span><h1>Dashboard</h1></div></div>

    @if (stats.isLoading() && !stats.value()) {
      <div class="kpis">@for (i of [1, 2, 3, 4]; track i) { <div class="skeleton" style="height: 110px"></div> }</div>
      <div class="skeleton" style="height: 300px"></div>
    } @else if (stats.error()) {
      <div class="alert error">Could not load stats.</div>
    } @else if (stats.value(); as s) {
      <div class="kpis" data-stagger>
        <div class="card kpi k1"><span class="muted small">💰 Revenue (paid)</span><strong><app-count [value]="s.totals.revenue" [currency]="true" /></strong></div>
        <div class="card kpi k2"><span class="muted small">📦 Orders</span><strong><app-count [value]="s.totals.orders" /></strong></div>
        <div class="card kpi k3"><span class="muted small">📱 Products</span><strong><app-count [value]="s.totals.products" /></strong></div>
        <div class="card kpi k4"><span class="muted small">👥 Users</span><strong><app-count [value]="s.totals.users" /></strong></div>
      </div>

      <div class="grid two" data-reveal>
        <section class="card">
          <div class="row-between">
            <h3>Sales — last 14 days</h3>
            <span class="muted small">{{ periodRevenue() | currency: 'INR' : 'symbol' : '1.0-0' }} total</span>
          </div>
          <div class="chart" role="img" [attr.aria-label]="'Daily revenue for the last 14 days'">
            @for (d of s.salesByDay; track d.date; let i = $index) {
              <div class="bar-col" [style.--i]="i" [title]="d.date + ': ' + (d.revenue | currency: 'INR' : 'symbol' : '1.0-0') + ' · ' + d.orders + ' orders'">
                <div class="bar" [style.height.%]="maxRevenue() ? (d.revenue / maxRevenue()) * 100 : 0"></div>
                <span class="tick">{{ d.date.slice(8) }}</span>
              </div>
            }
          </div>
        </section>

        <section class="card">
          <h3>Orders by status</h3>
          @for (st of statuses; track st) {
            <div class="status-row">
              <span class="badge" [class]="st">{{ st }}</span>
              <div class="track"><div class="fill" [class]="st" [style.width.%]="s.totals.orders ? ((s.ordersByStatus[st] || 0) / s.totals.orders) * 100 : 0"></div></div>
              <strong>{{ s.ordersByStatus[st] || 0 }}</strong>
            </div>
          }
        </section>
      </div>

      <div class="grid two mt" data-reveal>
        <section class="card">
          <h3>Top products</h3>
          @for (p of s.topProducts; track p._id; let i = $index) {
            <div class="list-row">
              <span class="rank">{{ i + 1 }}</span>
              <span class="grow">{{ p.name }}</span>
              <span class="muted small">{{ p.sold }} sold</span>
              <strong>{{ p.revenue | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
            </div>
          } @empty {
            <p class="muted">No sales yet.</p>
          }
        </section>

        <section class="card">
          <div class="row-between"><h3>Low stock</h3><a routerLink="/admin/products" class="small">Manage →</a></div>
          @for (p of s.lowStock; track p._id) {
            <div class="list-row">
              <a class="grow" [routerLink]="['/admin/products', p._id]">{{ p.name }}</a>
              <span class="badge" [class.danger]="p.countInStock === 0" [class.pending]="p.countInStock > 0">
                {{ p.countInStock === 0 ? 'Out of stock' : p.countInStock + ' left' }}
              </span>
            </div>
          } @empty {
            <p class="muted">All products are well stocked.</p>
          }
        </section>
      </div>

      <section class="mt" data-reveal>
        <div class="row-between mb"><h3>Recent orders</h3><a routerLink="/admin/orders" class="small">View all →</a></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              @for (o of s.recentOrders; track o._id) {
                <tr>
                  <td><a [routerLink]="['/orders', o._id]">#{{ o._id.slice(-8).toUpperCase() }}</a></td>
                  <td>{{ customer(o) }}</td>
                  <td>{{ o.createdAt | date: 'short' }}</td>
                  <td>{{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
                  <td><span class="badge" [class]="o.status">{{ o.status }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
  styles: `
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 20px; }
    .kpi { display: flex; flex-direction: column; gap: 6px; overflow: hidden; }
    .kpi::after { content: ''; position: absolute; right: -30px; top: -30px; width: 110px; height: 110px; border-radius: 50%; filter: blur(30px); opacity: 0.5; }
    .k1::after { background: #8b7bff; } .k2::after { background: #22d3ee; } .k3::after { background: #f472b6; } .k4::after { background: #34d399; }
    .kpi strong { font-family: var(--font-display); font-size: 1.9rem; font-weight: 600; }
    .two { grid-template-columns: 1.4fr 1fr; }
    .chart { display: flex; align-items: flex-end; gap: 7px; height: 220px; padding-top: 14px; }
    .bar-col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 6px; }
    .bar { width: 100%; min-height: 2px; background: linear-gradient(180deg, #22d3ee, #8b7bff 60%, rgb(139 123 255 / 0.3)); border-radius: 8px 8px 2px 2px;
      transform-origin: bottom; animation: bar-up 1.1s var(--ease) both; animation-delay: calc(var(--i) * 45ms + 0.2s); transition: filter 0.3s, transform 0.3s; }
    .bar-col:hover .bar { filter: brightness(1.3) drop-shadow(0 0 10px rgb(139 123 255 / 0.8)); }
    @keyframes bar-up { from { transform: scaleY(0); } }
    .tick { font-size: 0.7rem; color: var(--c-muted); }
    .status-row { display: grid; grid-template-columns: 110px 1fr 36px; gap: 10px; align-items: center; margin-bottom: 12px; }
    .track { height: 8px; background: rgb(var(--ink) / 0.07); border-radius: 999px; overflow: hidden; }
    .fill { height: 100%; border-radius: 999px; background: var(--c-muted); animation: grow 1.4s 0.3s var(--ease) both; }
    @keyframes grow { from { width: 0; } }
    .fill.pending { background: var(--c-warning); }
    .fill.processing { background: var(--c-info); }
    .fill.shipped { background: var(--c-primary); }
    .fill.delivered { background: linear-gradient(90deg, #10b981, #34d399); }
    .fill.cancelled { background: var(--c-danger); }
    .list-row { display: flex; gap: 10px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--c-border); }
    .list-row:last-child { border-bottom: 0; }
    .rank { width: 26px; height: 26px; border-radius: 50%; background: var(--grad); color: #fff; display: grid; place-items: center; font-size: 0.78rem; font-weight: 700; }
    @media (max-width: 960px) { .kpis { grid-template-columns: 1fr 1fr; } .two { grid-template-columns: 1fr; } }
  `,
})
export class AdminDashboard {
  private admin = inject(AdminService);
  protected statuses = STATUS_ORDER;
  protected stats = rxResource({ stream: () => this.admin.stats() });
  protected maxRevenue = computed(() => Math.max(0, ...(this.stats.value()?.salesByDay.map((d) => d.revenue) ?? [0])));
  protected periodRevenue = computed(() => this.stats.value()?.salesByDay.reduce((s, d) => s + d.revenue, 0) ?? 0);

  protected customer(o: Order) {
    return o.user && typeof o.user === 'object' ? o.user.name : 'Deleted user';
  }
}
