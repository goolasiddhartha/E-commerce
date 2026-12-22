import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { AdminService, NEXT_STATUSES } from '../core/order.service';
import { ToastService } from '../core/toast.service';
import { DeliveryPartnerRef, Order, OrderStatus } from '../core/models';
import { Pager } from '../shared/pager';

@Component({
  selector: 'app-admin-orders',
  imports: [CurrencyPipe, DatePipe, RouterLink, Pager, FormsModule],
  template: `
    <div class="page-head"><div><h1>Orders</h1><span class="muted">Ship paid orders and hand them to a delivery partner. Partners mark them delivered from their app.</span></div></div>

    <div class="tabs mb">
      @for (s of filters; track s.value) {
        <button class="btn btn-sm" [class.btn-outline]="status() !== s.value" (click)="setStatus(s.value)">{{ s.label }}</button>
      }
    </div>

    @if (orders.value(); as r) {
      <div class="table-wrap" [class.dim]="orders.isLoading()">
        <table class="table">
          <thead>
            <tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th><th>Delivery</th><th>Update</th></tr>
          </thead>
          <tbody>
            @for (o of r.items; track o._id) {
              <tr>
                <td class="nowrap"><a [routerLink]="['/orders', o._id]">#{{ o._id.slice(-8).toUpperCase() }}</a></td>
                <td>{{ customerName(o) }}<div class="muted small">{{ customerEmail(o) }}</div></td>
                <td class="nowrap">{{ o.createdAt | date: 'd MMM y' }}<div class="muted small">{{ o.createdAt | date: 'h:mm a' }}</div></td>
                <td><strong>{{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></td>
                <td>
                  <span class="small">{{ o.paymentMethod === 'card' ? 'Card' : 'COD' }}</span>
                  @if (o.isPaid) { <span class="badge success">Paid</span> } @else { <span class="badge pending">Unpaid</span> }
                </td>
                <td><span class="badge" [class]="o.status">{{ o.status }}</span></td>
                <td class="nowrap">
                  @if (partner(o); as p) {
                    <span class="rider">🛵 {{ p.name }}</span>
                    @if (o.deliveryAttempts?.length) { <div class="small warn">{{ o.deliveryAttempts!.length }} failed attempt{{ o.deliveryAttempts!.length > 1 ? 's' : '' }}</div> }
                    @else { <div class="muted small">{{ o.shippingAddress.city }}</div> }
                  } @else {
                    <span class="muted small">{{ o.shippingAddress.city }}</span>
                  }
                </td>
                <td class="nowrap update">
                  @if (shippingId() === o._id) {
                    <div class="ship-pick">
                      <select class="input" [(ngModel)]="pickedPartner" aria-label="Delivery partner">
                        <option value="">Auto-assign by city</option>
                        @for (p of partners.value() ?? []; track p._id) {
                          <option [value]="p._id">{{ p.name }} · {{ p.zone }} ({{ p.active }} active)</option>
                        }
                      </select>
                      <button class="btn btn-sm" (click)="ship(o)" [disabled]="busyId() === o._id">Ship</button>
                      <button class="btn btn-ghost btn-sm" (click)="shippingId.set(null)">✕</button>
                    </div>
                  } @else {
                  @for (next of nextStatuses[o.status]; track next) {
                    <button class="btn btn-sm" [class.btn-outline]="next === 'cancelled'" [class.danger-text]="next === 'cancelled'" (click)="advance(o, next)" [disabled]="busyId() === o._id">
                      {{ label(next) }}
                    </button>
                  } @empty {
                    <span class="muted small">—</span>
                  }
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="center muted">No orders found.</td></tr>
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
    .tabs .btn { border-radius: 999px; }
    .rider { font-weight: 600; font-size: 0.88rem; }
    .warn { color: var(--c-warning); }
    .update { position: relative; }
    .ship-pick {
      position: absolute; right: 8px; top: 50%; translate: 0 -50%; z-index: 5; display: flex; gap: 6px; align-items: center;
      padding: 8px; border-radius: 16px; background: rgb(var(--paper) / 0.97); border: 1px solid rgb(139 123 255 / 0.5);
      box-shadow: 0 20px 40px -12px rgb(0 0 0 / 0.8), 0 0 0 4px rgb(139 123 255 / 0.12); animation: pick-in 0.35s var(--ease);
    }
    .ship-pick .input { width: auto; padding: 6px 10px; font-size: 0.84rem; }
    @keyframes pick-in { from { opacity: 0; transform: translateX(10px); } }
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
  readonly statusParam = input<string>(undefined, { alias: 'status' });
  protected status = signal('');
  protected page = signal(1);
  protected busyId = signal<string | null>(null);
  protected shippingId = signal<string | null>(null);
  protected pickedPartner = '';
  protected partners = rxResource({ stream: () => this.admin.partners() });

  constructor() {
    // The console's alerts link straight to a filtered list, e.g. ?status=processing.
    effect(() => {
      const s = this.statusParam() ?? '';
      untracked(() => this.setStatus(s));
    });
  }

  protected partner(o: Order): DeliveryPartnerRef | null {
    return o.deliveryPartner && typeof o.deliveryPartner === 'object' ? o.deliveryPartner : null;
  }

  protected async ship(o: Order) {
    this.busyId.set(o._id);
    try {
      const updated = await firstValueFrom(this.admin.updateOrderStatus(o._id, 'shipped', undefined, this.pickedPartner || undefined));
      const p = this.partner(updated);
      this.toast.success(p ? `Shipped · ${p.name} will deliver it` : 'Order shipped');
      this.shippingId.set(null);
      this.pickedPartner = '';
      this.orders.reload();
      this.partners.reload();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busyId.set(null);
    }
  }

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
    if (next === 'shipped') {
      this.pickedPartner = '';
      this.shippingId.set(o._id);
      return;
    }
    if (next === 'delivered' && !confirm('Mark delivered from the console? Normally the delivery partner does this from their app.')) return;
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
