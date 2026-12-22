import { Component, computed, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { OrderService } from '../core/order.service';
import { ToastService } from '../core/toast.service';
import { AuthService } from '../core/auth.service';
import { OrderStatus } from '../core/models';

const STEPS: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered'];

@Component({
  selector: 'app-order-detail',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="container page">
      @if (order.isLoading() && !order.value()) {
        <div class="spinner"></div>
      } @else if (order.error()) {
        <div class="empty card">
          <h3>Order not found</h3>
          <a routerLink="/account/orders" class="btn">My orders</a>
        </div>
      } @else if (order.value(); as o) {
        @if (placed() && o.status !== 'cancelled') {
          <div class="alert success">Thank you! Your order has been placed.</div>
        }
        <div class="page-head">
          <div>
            <h1>Order #{{ o._id.slice(-8).toUpperCase() }}</h1>
            <span class="muted">Placed {{ o.createdAt | date: 'medium' }}</span>
          </div>
          <span class="badge" [class]="o.status">{{ o.status }}</span>
        </div>

        @if (o.status !== 'cancelled') {
          <ol class="steps card">
            @for (s of steps; track s; let i = $index) {
              <li [class.done]="i <= stepIndex()" [class.current]="i === stepIndex()">
                <span class="dot">{{ i < stepIndex() ? '✓' : i + 1 }}</span>
                <span class="label">{{ s }}</span>
              </li>
            }
          </ol>
        } @else {
          <div class="alert error">This order was cancelled. Any reserved stock has been released.</div>
        }

        <div class="layout">
          <div class="stack">
            <section class="card">
              <h3>Items</h3>
              @for (item of o.items; track item.product) {
                <div class="line">
                  @if (item.image) { <img [src]="item.image" alt="" /> }
                  <a class="grow" [routerLink]="['/product', item.product]">{{ item.name }}</a>
                  <span class="muted">{{ item.qty }} × {{ item.price | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  <strong>{{ item.qty * item.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                </div>
              }
            </section>

            <section class="card two">
              <div>
                <h3>Shipping to</h3>
                <p>
                  {{ o.shippingAddress.fullName }}<br />
                  {{ o.shippingAddress.address }}<br />
                  {{ o.shippingAddress.city }}, {{ o.shippingAddress.postalCode }}<br />
                  {{ o.shippingAddress.country }}<br />
                  <span class="muted">{{ o.shippingAddress.phone }}</span>
                </p>
                @if (o.deliveredAt) { <span class="badge delivered">Delivered {{ o.deliveredAt | date: 'mediumDate' }}</span> }
              </div>
              <div>
                <h3>Payment</h3>
                <p>{{ o.paymentMethod === 'card' ? 'Card (simulated)' : 'Cash on delivery' }}</p>
                @if (o.isPaid) {
                  <span class="badge success">Paid {{ o.paidAt | date: 'medium' }}</span>
                  @if (o.paymentResult?.id) { <div class="muted small mt">Ref: {{ o.paymentResult?.id }}</div> }
                } @else {
                  <span class="badge pending">Not paid</span>
                }
              </div>
            </section>

            <section class="card">
              <h3>History</h3>
              <ul class="history">
                @for (h of o.statusHistory; track $index) {
                  <li>
                    <span class="badge" [class]="h.status">{{ h.status }}</span>
                    <span class="grow">{{ h.note }}</span>
                    <span class="muted small">{{ h.at | date: 'medium' }}</span>
                  </li>
                }
              </ul>
            </section>
          </div>

          <aside class="card summary">
            <h3>Summary</h3>
            <div class="summary-line"><span>Items</span><span>{{ o.itemsPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
            <div class="summary-line"><span>Shipping</span><span>{{ o.shippingPrice ? (o.shippingPrice | currency: 'INR' : 'symbol' : '1.0-0') : 'Free' }}</span></div>
            <div class="summary-line"><span>GST</span><span>{{ o.taxPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
            <div class="summary-line total"><span>Total</span><span>{{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>

            @if (canPay()) {
              <div class="pay-box">
                <p class="small muted">Demo payment gateway — clicking below simulates a successful card payment. No real money is charged.</p>
                <button class="btn btn-success btn-lg btn-block" (click)="pay()" [disabled]="busy()">
                  {{ busy() ? 'Processing…' : 'Pay ' + (o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0') }}
                </button>
              </div>
            }
            @if (canCancel()) {
              <button class="btn btn-outline btn-block mt" (click)="cancel()" [disabled]="busy()">Cancel order</button>
            }
            <a routerLink="/account/orders" class="small back">← All my orders</a>
          </aside>
        </div>
      }
    </div>
  `,
  styles: `
    .steps { display: flex; justify-content: space-between; list-style: none; margin: 0 0 20px; padding: 20px 28px; counter-reset: s; }
    .steps li { display: flex; flex-direction: column; align-items: center; gap: 6px; flex: 1; position: relative; color: var(--c-muted); text-transform: capitalize; font-size: 0.9rem; }
    .steps li:not(:last-child)::after { content: ''; position: absolute; top: 15px; left: calc(50% + 20px); right: calc(-50% + 20px); height: 2px; background: var(--c-border); }
    .steps li.done:not(:last-child)::after { background: var(--c-primary); }
    .dot { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: #f3f4f6; font-weight: 700; }
    .done .dot { background: var(--c-primary); color: #fff; }
    .current .label { color: var(--c-primary); font-weight: 700; }
    .layout { display: grid; grid-template-columns: 1fr 340px; gap: 24px; align-items: start; }
    .line { display: flex; gap: 12px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--c-border); }
    .line:last-child { border-bottom: 0; }
    .line img { width: 52px; height: 52px; border-radius: 8px; object-fit: contain; }
    .line a { color: var(--c-text); }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    .history { list-style: none; padding: 0; margin: 0; }
    .history li { display: flex; gap: 12px; align-items: center; padding: 8px 0; border-bottom: 1px dashed var(--c-border); }
    .history li:last-child { border-bottom: 0; }
    .pay-box { margin-top: 16px; padding: 14px; border-radius: 10px; background: var(--c-success-50); }
    .back { display: block; margin-top: 14px; text-align: center; }
    @media (max-width: 860px) { .layout, .two { grid-template-columns: 1fr; } .steps { padding: 16px 8px; } }
  `,
})
export class OrderDetailPage {
  readonly id = input.required<string>();
  readonly placedParam = input<string>(undefined, { alias: 'placed' });

  private orders = inject(OrderService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);

  protected steps = STEPS;
  protected busy = signal(false);
  protected placed = computed(() => this.placedParam() === '1');

  protected order = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.orders.get(params),
  });

  protected stepIndex = computed(() => STEPS.indexOf(this.order.value()?.status ?? 'pending'));

  private isOwner = computed(() => {
    const u = this.order.value()?.user;
    const id = typeof u === 'string' ? u : u?._id;
    return id === this.auth.user()?._id;
  });

  protected canPay = computed(() => {
    const o = this.order.value();
    return !!o && this.isOwner() && o.paymentMethod === 'card' && !o.isPaid && o.status !== 'cancelled';
  });

  protected canCancel = computed(() => {
    const o = this.order.value();
    return !!o && this.isOwner() && (o.status === 'pending' || o.status === 'processing');
  });

  protected async pay() {
    this.busy.set(true);
    try {
      const updated = await firstValueFrom(this.orders.pay(this.id()));
      this.order.set(updated);
      this.toast.success('Payment successful!');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  protected async cancel() {
    if (!confirm('Cancel this order?')) return;
    this.busy.set(true);
    try {
      const updated = await firstValueFrom(this.orders.cancel(this.id()));
      this.order.set(updated);
      this.toast.success('Order cancelled');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
