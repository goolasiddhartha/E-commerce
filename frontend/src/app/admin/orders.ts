import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { AdminService, NEXT_STATUSES } from '../core/order.service';
import { ToastService } from '../core/toast.service';
import { Order, OrderStatus } from '../core/models';
import { Pager } from '../shared/pager';

@Component({
  selector: 'app-admin-orders',
  imports: [CurrencyPipe, DatePipe, RouterLink, Pager],
  template: `
    <div class="page-head"><h1>Orders</h1></div>

    <div class="tabs mb">
      @for (s of filters; track s.value) {
        <button class="btn btn-sm" [class.btn-outline]="status() !== s.value" (click)="setStatus(s.value)">{{ s.label }}</button>
      }
    </div>

    @if (orders.value(); as r) {
      <div class="table-wrap" [class.dim]="orders.isLoading()">
        <table class="table">
          <thead>
            <tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th><th>Update</th></tr>
          </thead>
          <tbody>
            @for (o of r.items; track o._id) {
              <tr>
                <td class="nowrap"><a [routerLink]="['/orders', o._id]">#{{ o._id.slice(-8).toUpperCase() }}</a></td>
                <td>{{ customerName(o) }}<div class="muted small">{{ customerEmail(o) }}</div></td>
                <td class="nowrap">{{ o.createdAt | date: 'short' }}</td>
                <td><strong>{{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></td>
                <td>
                  <span class="small">{{ o.paymentMethod === 'card' ? 'Card' : 'COD' }}</span>
                  @if (o.isPaid) { <span class="badge success">Paid</span> } @else { <span class="badge pending">Unpaid</span> }
                </td>
                <td><span class="badge" [class]="o.status">{{ o.status }}</span></td>
                <td class="nowrap">
                  @for (next of nextStatuses[o.status]; track next) {
                    <button class="btn btn-sm" [class.btn-outline]="next === 'cancelled'" [class.danger-text]="next === 'cancelled'" (click)="advance(o, next)" [disabled]="busyId() === o._id">
                      {{ label(next) }}
                    </button>
                  } @empty {
                    <span class="muted small">—</span>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="center muted">No orders found.</td></tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager [page]="r.page" [pages]="r.pages" (pageChange)="page.set($event)" />
    } @else if (orders.isLoading()) {
      <div class="spinner"></div>
    }
  `,
  styles: `
    .tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    td .btn + .btn { margin-left: 6px; }
    .danger-text { color: var(--c-danger); }
    .badge { margin-left: 4px; }
    .dim { opacity: 0.6; }
  `,
})
export class AdminOrders {
  private admin = inject(AdminService);
  private toast = inject(ToastService);

  protected nextStatuses = NEXT_STATUSES;
  protected filters = [
    { value: '', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'processing', label: 'Processing' },
    { value: 'shipped', label: 'Shipped' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'cancelled', label: 'Cancelled' },
  ];
  protected status = signal('');
  protected page = signal(1);
  protected busyId = signal<string | null>(null);

  protected orders = rxResource({
    params: () => ({ page: this.page(), status: this.status() }),
    stream: ({ params }) => this.admin.orders(params.page, params.status),
  });

  protected setStatus(s: string) {
    this.status.set(s);
    this.page.set(1);
  }

  protected label(s: OrderStatus) {
    return { pending: 'Pending', processing: 'Process', shipped: 'Ship', delivered: 'Deliver', cancelled: 'Cancel' }[s];
  }

  protected customerName(o: Order) {
    return o.user && typeof o.user === 'object' ? o.user.name : 'Deleted user';
  }

  protected customerEmail(o: Order) {
    return o.user && typeof o.user === 'object' ? o.user.email : '';
  }

  protected async advance(o: Order, next: OrderStatus) {
    if (next === 'cancelled' && !confirm('Cancel this order? Stock will be restored.')) return;
    this.busyId.set(o._id);
    try {
      await firstValueFrom(this.admin.updateOrderStatus(o._id, next));
      this.toast.success(`Order marked ${next}`);
      this.orders.reload();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busyId.set(null);
    }
  }
}
