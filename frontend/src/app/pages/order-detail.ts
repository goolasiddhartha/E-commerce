import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { OrderService } from '../core/order.service';
import { ToastService } from '../core/toast.service';
import { AuthService } from '../core/auth.service';
import { Order, OrderStatus } from '../core/models';
import { confetti } from '../motion/confetti';

const STEPS: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered'];
const STEP_INFO: Record<string, [string, string]> = {
  pending: ['🧾', 'Order placed'],
  processing: ['📦', 'Packed'],
  shipped: ['🚚', 'Shipped'],
  delivered: ['🏠', 'Delivered'],
};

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
          <div class="thanks" data-reveal>
            <span class="tick">✓</span>
            <div><strong>Thank you, {{ o.shippingAddress.fullName.split(' ')[0] }}! Your order has been placed.</strong>
              <div class="muted small">We'll email you as it moves from packing to delivery.</div></div>
          </div>
        }
        <div class="page-head">
          <div>
            <h1>Order #{{ o._id.slice(-8).toUpperCase() }}</h1>
            <span class="muted">Placed {{ o.createdAt | date: 'medium' }}</span>
          </div>
          <span class="badge" [class]="o.status">{{ o.status }}</span>
        </div>

        @if (o.status !== 'cancelled') {
          <div class="steps card" data-reveal>
            <div class="rail"><i [style.width.%]="(stepIndex() / (steps.length - 1)) * 100"></i></div>
            @for (s of steps; track s; let i = $index) {
              <div class="step" [class.done]="i <= stepIndex()" [class.current]="i === stepIndex()" [style.--d]="i * 0.25 + 's'">
                <span class="dot">{{ info(s)[0] }}</span>
                <span class="label">{{ info(s)[1] }}</span>
                <span class="when">{{ (when(o, s) | date: 'd MMM, h:mm a') ?? (i > stepIndex() ? 'Upcoming' : '') }}</span>
              </div>
            }
          </div>
        } @else {
          <div class="alert error">This order was cancelled. Any reserved stock has been released.</div>
        }

        @if (partner(); as p) {
          <div class="rider card" data-reveal>
            <span class="rider-avatar">🛵</span>
            <div class="grow">
              @if (o.status === 'shipped') {
                <strong>{{ p.name }} is delivering your order</strong>
                <div class="muted small">ShopCloud delivery partner · {{ p.zone }}@if (o.paymentMethod === 'cod' && !o.isPaid) { · keep {{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }} ready in cash }</div>
              } @else {
                <strong>Delivered by {{ p.name }}</strong>
                <div class="muted small">{{ o.deliveredAt | date: 'EEEE, d MMM · h:mm a' }}</div>
              }
              @if (o.status === 'shipped' && o.deliveryAttempts?.length) {
                <div class="attempt">⚠️ We tried to deliver on {{ o.deliveryAttempts!.at(-1)!.at | date: 'd MMM, h:mm a' }} ({{ o.deliveryAttempts!.at(-1)!.reason }}). We'll try again.</div>
              }
            </div>
            @if (o.status === 'shipped' && p.phone && isOwner()) {
              <a class="btn btn-outline btn-sm" [href]="'tel:' + p.phone">📞 Call {{ p.name.split(' ')[0] }}</a>
            }
          </div>
        }

        <div class="layout">
          <div class="stack">
            <section class="card" data-reveal>
              <h3>Items</h3>
              @for (item of o.items; track item.product) {
                <div class="line">
                  @if (item.image) { <img class="photo" [src]="item.image" alt="" /> }
                  <a class="grow" [routerLink]="['/product', item.product]">{{ item.name }}</a>
                  <span class="muted">{{ item.qty }} × {{ item.price | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  <strong>{{ item.qty * item.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                </div>
              }
            </section>

            <section class="card two" data-reveal="1">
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

            <section class="card" data-reveal="2">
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

          <aside class="card summary" data-reveal="1">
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
    .thanks { display: flex; align-items: center; gap: 16px; padding: 18px 20px; border-radius: 20px; margin-bottom: 22px;
      background: linear-gradient(100deg, rgb(52 211 153 / 0.16), rgb(34 211 238 / 0.06)); border: 1px solid rgb(52 211 153 / 0.35); }
    .tick { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; color: #04120c;
      background: linear-gradient(135deg, #34d399, #22d3ee); box-shadow: 0 0 0 0 rgb(52 211 153 / 0.6); animation: ping 1.6s 0.3s 2 var(--ease); flex-shrink: 0; }
    @keyframes ping { 70% { box-shadow: 0 0 0 18px rgb(52 211 153 / 0); } 100% { box-shadow: 0 0 0 0 rgb(52 211 153 / 0); } }
    .steps { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); margin: 0 0 22px; padding: 26px 16px 22px; }
    .rail { position: absolute; top: 49px; left: 12.5%; right: 12.5%; height: 3px; border-radius: 3px; background: rgb(var(--ink) / 0.08); overflow: hidden; }
    .rail i { display: block; height: 100%; border-radius: 3px; background: var(--grad); box-shadow: 0 0 14px rgb(139 123 255 / 0.8); animation: fill 1.6s 0.3s both var(--ease); }
    @keyframes fill { from { width: 0; } }
    .step { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; color: var(--c-muted); }
    .dot { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; font-size: 1.3rem; background: var(--c-solid); border: 1px solid var(--c-border-strong);
      filter: grayscale(1); opacity: 0.55; transition: all 0.6s var(--ease); transition-delay: var(--d); }
    .done .dot { filter: none; opacity: 1; background: linear-gradient(135deg, #2b2470, #0f4c5c); border-color: rgb(139 123 255 / 0.6); }
    .current .dot { box-shadow: 0 0 0 0 rgb(139 123 255 / 0.7); animation: pulse 2s infinite; }
    @keyframes pulse { 70% { box-shadow: 0 0 0 14px rgb(139 123 255 / 0); } 100% { box-shadow: 0 0 0 0 rgb(139 123 255 / 0); } }
    .label { font-weight: 600; font-size: 0.92rem; }
    .done .label { color: var(--c-text); }
    .current .label { color: var(--t-violet); }
    .when { font-size: 0.76rem; color: var(--c-muted); min-height: 1em; }
    .rider { display: flex; align-items: center; gap: 16px; margin-bottom: 22px; border-color: rgb(34 211 238 / 0.35); background: linear-gradient(100deg, rgb(34 211 238 / 0.1), rgb(139 123 255 / 0.06)); }
    .rider-avatar { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; font-size: 1.4rem; background: rgb(34 211 238 / 0.15); flex-shrink: 0; }
    .attempt { margin-top: 8px; font-size: 0.86rem; color: var(--t-amber); }
    .layout { display: grid; grid-template-columns: 1fr 360px; gap: 24px; align-items: start; }
    .line { display: flex; gap: 14px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--c-border); }
    .line:last-child { border-bottom: 0; }
    .line img { width: 58px; height: 58px; border-radius: 12px; object-fit: contain; padding: 4px; }
    .line a { color: var(--c-text); }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    .two p { color: var(--c-text-2); }
    .history { list-style: none; padding: 0 0 0 18px; margin: 0; position: relative; }
    .history::before { content: ''; position: absolute; left: 4px; top: 8px; bottom: 8px; width: 2px; background: linear-gradient(var(--c-primary), transparent); }
    .history li { position: relative; display: flex; gap: 12px; align-items: center; padding: 10px 0; }
    .history li::before { content: ''; position: absolute; left: -18px; width: 10px; height: 10px; border-radius: 50%; background: var(--c-primary); box-shadow: 0 0 10px var(--c-primary); }
    .summary { position: sticky; top: 130px; }
    .pay-box { margin-top: 18px; padding: 16px; border-radius: 16px; background: var(--c-success-50); border: 1px solid rgb(52 211 153 / 0.3); }
    .back { display: block; margin-top: 16px; text-align: center; }
    @media (max-width: 860px) {
      .layout, .two { grid-template-columns: 1fr; }
      .summary { position: static; }
      .steps { padding: 20px 4px; }
      .dot { width: 40px; height: 40px; font-size: 1.1rem; }
      .rail { top: 41px; }
      .when { display: none; }
    }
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

  protected info(s: string) {
    return STEP_INFO[s];
  }

  protected when(o: Order, s: string) {
    return o.statusHistory.find((h) => h.status === s)?.at ?? null;
  }

  protected stepIndex = computed(() => STEPS.indexOf(this.order.value()?.status ?? 'pending'));

  protected partner = computed(() => {
    const p = this.order.value()?.deliveryPartner;
    return p && typeof p === 'object' ? p : null;
  });

  protected isOwner = computed(() => {
    const u = this.order.value()?.user;
    const id = typeof u === 'string' ? u : u?._id;
    return id === this.auth.user()?._id;
  });

  constructor() {
    // Celebrate a freshly placed order once it has loaded.
    effect(() => {
      if (this.placed() && this.order.value() && untracked(() => !this.celebrated)) {
        this.celebrated = true;
        setTimeout(() => confetti(), 350);
      }
    });
  }
  private celebrated = false;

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
      confetti();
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
