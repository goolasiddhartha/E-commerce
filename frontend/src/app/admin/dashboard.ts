import { Component, computed, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { AdminService } from '../core/order.service';
import { Order, OrderStatus } from '../core/models';

const STATUS_ORDER: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

@Component({
  selector: 'app-admin-dashboard',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="page-head"><h1>Dashboard</h1></div>

    @if (stats.isLoading() && !stats.value()) {
      <div class="spinner"></div>
    } @else if (stats.error()) {
      <div class="alert error">Could not load stats.</div>
    } @else if (stats.value(); as s) {
      <div class="kpis">
        <div class="card kpi"><span class="muted small">Revenue (paid)</span><strong>{{ s.totals.revenue | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></div>
        <div class="card kpi"><span class="muted small">Orders</span><strong>{{ s.totals.orders }}</strong></div>
        <div class="card kpi"><span class="muted small">Products</span><strong>{{ s.totals.products }}</strong></div>
        <div class="card kpi"><span class="muted small">Users</span><strong>{{ s.totals.users }}</strong></div>
      </div>

      <div class="grid two">
        <section class="card">
          <div class="row-between">
            <h3>Sales — last 14 days</h3>
            <span class="muted small">{{ periodRevenue() | currency: 'INR' : 'symbol' : '1.0-0' }} total</span>
          </div>
          <div class="chart" role="img" [attr.aria-label]="'Daily revenue for the last 14 days'">
            @for (d of s.salesByDay; track d.date) {
              <div class="bar-col" [title]="d.date + ': ' + (d.revenue | currency: 'INR' : 'symbol' : '1.0-0') + ' · ' + d.orders + ' orders'">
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

      <div class="grid two mt">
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

      <section class="mt">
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
    .kpi { display: flex; flex-direction: column; gap: 4px; }
    .kpi strong { font-size: 1.6rem; }
    .two { grid-template-columns: 1.4fr 1fr; }
    .chart { display: flex; align-items: flex-end; gap: 6px; height: 200px; padding-top: 12px; }
    .bar-col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; }
    .bar { width: 100%; min-height: 2px; background: linear-gradient(180deg, #6366f1, #4f46e5); border-radius: 4px 4px 0 0; transition: height 0.4s; }
    .tick { font-size: 0.7rem; color: var(--c-muted); }
    .status-row { display: grid; grid-template-columns: 100px 1fr 30px; gap: 10px; align-items: center; margin-bottom: 10px; }
    .track { height: 8px; background: #f3f4f6; border-radius: 999px; overflow: hidden; }
    .fill { height: 100%; border-radius: 999px; background: var(--c-muted); }
    .fill.pending { background: var(--c-warning); }
    .fill.processing { background: var(--c-info); }
    .fill.shipped { background: var(--c-primary); }
    .fill.delivered { background: var(--c-success); }
    .fill.cancelled { background: var(--c-danger); }
    .list-row { display: flex; gap: 10px; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--c-border); }
    .list-row:last-child { border-bottom: 0; }
    .rank { width: 24px; height: 24px; border-radius: 50%; background: var(--c-primary-50); color: var(--c-primary); display: grid; place-items: center; font-size: 0.8rem; font-weight: 700; }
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
