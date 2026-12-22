import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { DELIVERY_FAIL_REASONS, DeliveryService } from '../core/order.service';
import { ToastService } from '../core/toast.service';
import { Order } from '../core/models';
import { CountUp } from '../motion/count-up';
import { confetti } from '../motion/confetti';
import { ThemeToggle } from '../shared/theme-toggle';

type Sheet = { kind: 'deliver' | 'fail'; order: Order } | null;

/**
 * ShopCloud Delivery: the app delivery partners get after login.
 * Mobile-first run sheet: today's parcels, cash to collect, call / navigate,
 * mark delivered (with cash confirmation for COD) or log a failed attempt.
 */
@Component({
  selector: 'app-delivery',
  imports: [CurrencyPipe, DatePipe, FormsModule, CountUp, ThemeToggle],
  template: `
    <div class="app">
      <header class="bar">
        <div class="brand"><span class="mark">S</span><div><strong>ShopCloud</strong><small>Delivery partner</small></div></div>
        <button class="duty" [class.off]="!onDuty()" (click)="onDuty.set(!onDuty())">
          <i></i>{{ onDuty() ? 'On duty' : 'Off duty' }}
        </button>
        <app-theme-toggle />
        <button class="avatar" (click)="menu.set(!menu())" aria-label="Account">{{ initials() }}</button>
        @if (menu()) {
          <div class="dropdown" (click)="menu.set(false)">
            <div class="dd-head"><strong>{{ auth.user()?.name }}</strong><small>{{ auth.user()?.zone }} · {{ auth.user()?.email }}</small></div>
            <button (click)="auth.logout()">↩ Log out</button>
          </div>
        }
      </header>

      <section class="hello">
        <span class="eyebrow">{{ today | date: 'EEEE, d MMMM' }}</span>
        <h1>{{ greeting() }}, {{ firstName() }}.</h1>
        <p class="muted">
          @if (summary(); as s) {
            @if (s.toDeliver) { You have <strong>{{ s.toDeliver }} {{ s.toDeliver === 1 ? 'parcel' : 'parcels' }}</strong> to deliver in {{ auth.user()?.zone }}. }
            @else { All parcels delivered. Nice work! }
          }
        </p>
      </section>

      <section class="stats">
        <div class="stat s1"><small>To deliver</small><b><app-count [value]="summary()?.toDeliver ?? 0" /></b></div>
        <div class="stat s2"><small>Cash to collect</small><b><app-count [value]="summary()?.codToCollect ?? 0" [currency]="true" /></b></div>
        <div class="stat s3"><small>Delivered today</small><b><app-count [value]="summary()?.deliveredToday ?? 0" /></b></div>
        <div class="stat s4"><small>Cash collected today</small><b><app-count [value]="summary()?.cashCollectedToday ?? 0" [currency]="true" /></b></div>
      </section>

      <nav class="tabs" role="tablist">
        <button role="tab" [class.on]="tab() === 'active'" (click)="tab.set('active')">To deliver <em>{{ summary()?.toDeliver ?? 0 }}</em></button>
        <button role="tab" [class.on]="tab() === 'done'" (click)="tab.set('done')">Completed <em>{{ summary()?.deliveredTotal ?? 0 }}</em></button>
        <span class="ink" [class.right]="tab() === 'done'"></span>
      </nav>

      @if (run.isLoading() && !run.value()) {
        @for (i of [1, 2, 3]; track i) { <div class="skeleton" style="height: 210px; margin-bottom: 14px"></div> }
      } @else if (run.error()) {
        <div class="alert error">Could not load your deliveries. Pull to refresh or try again.</div>
      } @else {
        <div class="list">
          @for (o of run.value()?.items ?? []; track o._id; let i = $index) {
            <article class="job" [class.done]="o.status === 'delivered'" [style.--i]="i" animate.leave="leaving">
              <div class="job-top">
                <span class="stop">{{ tab() === 'active' ? 'Stop ' + (i + 1) : '✓' }}</span>
                <span class="id">#{{ o._id.slice(-8).toUpperCase() }}</span>
                @if (o.paymentMethod === 'cod' && !o.isPaid) {
                  <span class="pay cod">💵 Collect {{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                } @else {
                  <span class="pay paid">{{ o.paymentMethod === 'cod' ? 'Cash collected' : 'Prepaid' }}</span>
                }
              </div>

              <h3>{{ o.shippingAddress.fullName }}</h3>
              <p class="addr">{{ o.shippingAddress.address }}<br />{{ o.shippingAddress.city }} {{ o.shippingAddress.postalCode }}</p>

              <div class="items">
                @for (it of o.items; track it.product) {
                  <span class="item">@if (it.image) { <img [src]="it.image" alt="" /> } {{ it.qty }} × {{ it.name }}</span>
                }
              </div>

              @if (o.deliveryAttempts?.length) {
                <div class="attempts">⚠️ {{ o.deliveryAttempts!.length }} failed attempt{{ o.deliveryAttempts!.length > 1 ? 's' : '' }} · last: {{ o.deliveryAttempts!.at(-1)?.reason }}</div>
              }

              @if (o.status === 'shipped') {
                <div class="actions">
                  <a class="btn btn-outline btn-sm" [href]="telHref(o)">📞 Call</a>
                  <a class="btn btn-outline btn-sm" [href]="mapsUrl(o)" target="_blank" rel="noopener">🧭 Navigate</a>
                  <button class="btn btn-ghost btn-sm fail" (click)="open('fail', o)">Couldn't deliver</button>
                  <button class="btn btn-success deliver" (click)="open('deliver', o)">Mark delivered</button>
                </div>
              } @else {
                <div class="muted small">Delivered {{ o.deliveredAt | date: 'd MMM, h:mm a' }}</div>
              }
            </article>
          } @empty {
            <div class="empty card">
              <div class="big">{{ tab() === 'active' ? '🎉' : '📭' }}</div>
              <h3>{{ tab() === 'active' ? 'No parcels left' : 'Nothing completed yet' }}</h3>
              <p class="muted">{{ tab() === 'active' ? 'New shipments for your zone appear here as soon as the store ships them.' : 'Delivered parcels will show up here.' }}</p>
            </div>
          }
        </div>
      }

      @if (sheet(); as sh) {
        <div class="scrim" (click)="close()"></div>
        <div class="sheet" role="dialog" aria-modal="true">
          <span class="grip"></span>
          @if (sh.kind === 'deliver') {
            <h3>Deliver to {{ sh.order.shippingAddress.fullName }}</h3>
            <p class="muted small">#{{ sh.order._id.slice(-8).toUpperCase() }} · {{ sh.order.items.length }} {{ sh.order.items.length === 1 ? 'item' : 'items' }}</p>
            @if (sh.order.paymentMethod === 'cod' && !sh.order.isPaid) {
              <div class="cash">
                <small>Collect in cash</small>
                <b>{{ sh.order.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</b>
              </div>
              <label class="check"><input type="checkbox" [(ngModel)]="cashOk" /> I collected {{ sh.order.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }} from the customer</label>
            } @else {
              <div class="cash paid"><small>Payment</small><b>Prepaid by card</b></div>
              <label class="check"><input type="checkbox" [(ngModel)]="cashOk" /> I handed the parcel to the customer</label>
            }
            <button class="btn btn-success btn-lg btn-block" (click)="deliver(sh.order)" [disabled]="!cashOk || busy()">
              {{ busy() ? 'Saving…' : 'Confirm delivery' }}
            </button>
          } @else {
            <h3>Couldn't deliver?</h3>
            <p class="muted small">The parcel stays with you and the customer is told we'll try again.</p>
            <div class="reasons">
              @for (r of reasons; track r) {
                <label class="reason" [class.on]="reason === r"><input type="radio" name="reason" [value]="r" [(ngModel)]="reason" /> {{ r }}</label>
              }
            </div>
            <button class="btn btn-lg btn-block" (click)="fail(sh.order)" [disabled]="!reason || busy()">{{ busy() ? 'Saving…' : 'Report attempt' }}</button>
          }
          <button class="btn btn-ghost btn-block" (click)="close()">Cancel</button>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .app { max-width: 620px; margin: 0 auto; padding: 0 16px 60px; }
    .bar { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 10px; padding: 14px 0; background: linear-gradient(180deg, var(--c-bg) 70%, transparent); }
    .brand { display: flex; align-items: center; gap: 10px; margin-right: auto; }
    .brand strong { display: block; font-family: var(--font-display); line-height: 1.1; }
    .brand small { color: var(--t-cyan); font-size: 0.72rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
    .mark { width: 36px; height: 36px; border-radius: 11px; background: linear-gradient(135deg, #22d3ee, #8b7bff); display: grid; place-items: center; font-weight: 800; color: #fff; }
    .duty { white-space: nowrap; display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; border: 1px solid rgb(52 211 153 / 0.4); background: rgb(52 211 153 / 0.12); color: var(--t-green); font: inherit; font-size: 0.82rem; font-weight: 600; cursor: pointer; transition: all 0.3s; }
    .duty i { width: 8px; height: 8px; border-radius: 50%; background: #34d399; box-shadow: 0 0 10px #34d399; animation: blink 1.6s infinite; }
    .duty.off { border-color: var(--c-border); background: var(--c-surface); color: var(--c-muted); }
    .duty.off i { background: #6e6e85; box-shadow: none; animation: none; }
    .avatar { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--grad); color: #fff; font-weight: 700; cursor: pointer; font: inherit; font-weight: 700; }
    .dropdown { position: absolute; right: 0; top: 62px; width: 260px; padding: 8px; border-radius: 18px; background: rgb(var(--paper) / 0.97); border: 1px solid var(--c-border-strong); box-shadow: var(--shadow); animation: rise 0.3s var(--ease); }
    .dd-head { padding: 8px 10px 10px; border-bottom: 1px solid var(--c-border); margin-bottom: 6px; }
    .dd-head small { display: block; color: var(--c-muted); font-size: 0.76rem; }
    .dropdown button { width: 100%; text-align: left; padding: 10px; border-radius: 12px; background: none; border: 0; color: var(--c-text); font: inherit; cursor: pointer; }
    .dropdown button:hover { background: var(--c-surface-2); }

    .hello { padding: 18px 0 6px; animation: rise 0.8s var(--ease) both; }
    .hello h1 { font-size: clamp(1.9rem, 7vw, 2.6rem); margin: 8px 0 6px; }
    .hello strong { color: var(--c-strong); }
    @keyframes rise { from { opacity: 0; transform: translateY(18px); } }

    .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 16px 0 22px; }
    .stat { position: relative; overflow: hidden; padding: 16px; border-radius: 20px; background: var(--c-surface); border: 1px solid var(--c-border); animation: rise 0.8s var(--ease) both; }
    .stat::after { content: ''; position: absolute; right: -24px; top: -24px; width: 90px; height: 90px; border-radius: 50%; filter: blur(26px); opacity: 0.45; }
    .s1::after { background: #8b7bff; } .s2::after { background: #fbbf24; } .s3::after { background: #34d399; } .s4::after { background: #22d3ee; }
    .s2 { animation-delay: 0.06s; } .s3 { animation-delay: 0.12s; } .s4 { animation-delay: 0.18s; }
    .stat small { color: var(--c-muted); font-size: 0.78rem; }
    .stat b { display: block; font-family: var(--font-display); font-size: 1.6rem; font-weight: 600; margin-top: 4px; }

    .tabs { position: relative; display: grid; grid-template-columns: 1fr 1fr; padding: 5px; border-radius: 999px; background: var(--c-surface); border: 1px solid var(--c-border); margin-bottom: 18px; }
    .tabs button { position: relative; z-index: 1; padding: 10px; border: 0; background: none; color: var(--c-muted); font: inherit; font-weight: 600; cursor: pointer; transition: color 0.3s; }
    .tabs button.on { color: var(--c-strong); }
    .tabs em { font-style: normal; font-size: 0.74rem; margin-left: 6px; padding: 2px 8px; border-radius: 999px; background: rgb(var(--ink) / 0.1); }
    .ink { position: absolute; top: 5px; bottom: 5px; left: 5px; width: calc(50% - 5px); border-radius: 999px; background: var(--grad); transition: transform 0.5s var(--ease); }
    .ink.right { transform: translateX(100%); }

    .list { display: flex; flex-direction: column; gap: 14px; }
    .job { padding: 18px; border-radius: 22px; background: linear-gradient(160deg, rgb(var(--ink) / 0.06), rgb(var(--ink) / 0.02)); border: 1px solid var(--c-border); animation: rise 0.7s var(--ease) both; animation-delay: calc(var(--i) * 70ms); }
    .job.leaving { animation: out 0.5s var(--ease) forwards; }
    @keyframes out { to { opacity: 0; transform: translateX(60px) scale(0.96); } }
    .job-top { display: flex; align-items: center; gap: 10px; }
    .stop { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; padding: 4px 10px; border-radius: 999px; background: var(--c-primary-50); color: var(--t-violet); }
    .done .stop { background: rgb(52 211 153 / 0.14); color: var(--t-green); }
    .id { font-size: 0.8rem; color: var(--c-muted); }
    .pay { margin-left: auto; font-size: 0.78rem; font-weight: 700; padding: 5px 10px; border-radius: 999px; white-space: nowrap; }
    .pay.cod { background: rgb(251 191 36 / 0.15); color: var(--t-amber); border: 1px solid rgb(251 191 36 / 0.35); }
    .pay.paid { background: rgb(52 211 153 / 0.12); color: var(--t-green); }
    .job h3 { margin: 14px 0 4px; font-size: 1.2rem; }
    .addr { margin: 0 0 12px; color: var(--c-text-2); line-height: 1.45; }
    .items { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .item { display: inline-flex; align-items: center; gap: 8px; font-size: 0.8rem; padding: 4px 10px 4px 4px; border-radius: 999px; background: rgb(var(--ink) / 0.05); border: 1px solid var(--c-border); }
    .item img { width: 26px; height: 26px; border-radius: 50%; object-fit: contain; background: var(--c-photo); padding: 2px; }
    .attempts { font-size: 0.82rem; color: var(--t-amber); margin-bottom: 12px; }
    .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .actions .btn { justify-content: center; }
    .fail { color: var(--t-red); }
    .deliver { font-weight: 700; }

    .empty { text-align: center; }
    .big { font-size: 3rem; animation: float 3s ease-in-out infinite; }
    @keyframes float { 50% { transform: translateY(-8px); } }

    .scrim { position: fixed; inset: 0; background: rgb(0 0 0 / 0.6); backdrop-filter: blur(4px); z-index: 40; animation: fade 0.3s; }
    @keyframes fade { from { opacity: 0; } }
    .sheet { position: fixed; left: 50%; bottom: 0; width: min(620px, 100%); translate: -50% 0; z-index: 41; padding: 14px 20px 26px; border-radius: 28px 28px 0 0; background: var(--c-solid); border: 1px solid var(--c-border-strong); border-bottom: 0; display: flex; flex-direction: column; gap: 12px; animation: up 0.45s var(--ease); }
    @keyframes up { from { transform: translateY(100%); } }
    .grip { width: 44px; height: 5px; border-radius: 5px; background: var(--c-star-off); margin: 0 auto 6px; }
    .sheet h3 { margin: 0; }
    .sheet p { margin: -6px 0 0; }
    .cash { padding: 16px; border-radius: 18px; background: rgb(251 191 36 / 0.1); border: 1px solid rgb(251 191 36 / 0.35); }
    .cash.paid { background: rgb(52 211 153 / 0.1); border-color: rgb(52 211 153 / 0.35); }
    .cash small { display: block; color: var(--c-muted); }
    .cash b { font-family: var(--font-display); font-size: 1.8rem; }
    .check { display: flex; gap: 10px; align-items: center; padding: 12px; border-radius: 14px; background: var(--c-surface); border: 1px solid var(--c-border); cursor: pointer; }
    .check input, .reason input { accent-color: var(--c-primary); width: 18px; height: 18px; }
    .reasons { display: flex; flex-direction: column; gap: 8px; }
    .reason { display: flex; gap: 10px; align-items: center; padding: 12px 14px; border-radius: 14px; background: var(--c-surface); border: 1px solid var(--c-border); cursor: pointer; transition: border-color 0.3s, background 0.3s; }
    .reason.on { border-color: var(--c-primary); background: var(--c-primary-50); }
    @media (min-width: 700px) { .stats { grid-template-columns: repeat(4, 1fr); } .app { padding-top: 10px; } }
  `,
  host: { '(document:keydown.escape)': 'close()' },
})
export class DeliveryApp {
  protected auth = inject(AuthService);
  private api = inject(DeliveryService);
  private toast = inject(ToastService);

  protected today = new Date();
  protected reasons = DELIVERY_FAIL_REASONS;
  protected tab = signal<'active' | 'done'>('active');
  protected onDuty = signal(true);
  protected menu = signal(false);
  protected sheet = signal<Sheet>(null);
  protected busy = signal(false);
  protected cashOk = false;
  protected reason = '';

  protected run = rxResource({ params: () => this.tab(), stream: ({ params }) => this.api.run(params) });
  protected summary = computed(() => this.run.value()?.summary);

  protected firstName = computed(() => (this.auth.user()?.name ?? '').split(' ')[0]);
  protected initials = computed(() => (this.auth.user()?.name ?? '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  protected greeting = computed(() => {
    const h = this.today.getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  });

  protected telHref(o: Order) {
    return 'tel:' + o.shippingAddress.phone.replace(/\s/g, '');
  }

  protected mapsUrl(o: Order) {
    const a = o.shippingAddress;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${a.address}, ${a.city} ${a.postalCode}, ${a.country}`)}`;
  }

  protected open(kind: 'deliver' | 'fail', order: Order) {
    this.cashOk = false;
    this.reason = '';
    this.sheet.set({ kind, order });
  }

  protected close() {
    if (!this.busy()) this.sheet.set(null);
  }

  protected async deliver(o: Order) {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.deliver(o._id, this.cashOk));
      this.busy.set(false);
      this.sheet.set(null);
      this.toast.success(`Delivered to ${o.shippingAddress.fullName.split(' ')[0]} · their order now shows delivered`);
      confetti(innerWidth / 2, innerHeight * 0.45, 70);
      this.run.reload();
    } catch (e) {
      this.toast.error(e);
      this.busy.set(false);
    }
  }

  protected async fail(o: Order) {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.attempt(o._id, this.reason));
      this.busy.set(false);
      this.sheet.set(null);
      this.toast.success('Attempt logged. The customer will see it on their order.');
      this.run.reload();
    } catch (e) {
      this.toast.error(e);
      this.busy.set(false);
    }
  }
}
