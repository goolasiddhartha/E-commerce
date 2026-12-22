import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { OrderService } from '../core/order.service';
import { Order } from '../core/models';

/**
 * A slim status strip at the top of the shop, shown only while the customer has orders on the way.
 * The shop stays about products; everything else about orders lives on the Orders page.
 */
@Component({
  selector: 'app-for-you',
  imports: [RouterLink],
  template: `
    @if (live().length) {
      <div class="strips">
        @for (o of live(); track o._id) {
          <a class="strip" [class]="o.status" [routerLink]="['/orders', o._id]">
            <img [src]="o.items[0].image" alt="" />
            <span class="txt">
              <strong>{{ title(o) }}</strong>
              <span class="muted">{{ o.items[0].name }}@if (o.items.length > 1) { + {{ o.items.length - 1 }} more }</span>
            </span>
            <span class="bar"><i [style.width.%]="progress(o)"></i></span>
            <span class="go">Track →</span>
          </a>
        }
        @if (more() > 0) {
          <a routerLink="/account/orders" class="more">+ {{ more() }} more on the way</a>
        }
      </div>
    }
  `,
  styles: `
    .strips { display: flex; flex-direction: column; gap: 8px; margin-bottom: 22px; }
    .strip { --tone: var(--c-primary); display: flex; align-items: center; gap: 14px; padding: 8px 16px 8px 8px; border-radius: 14px;
      border: 1px solid var(--c-border); background: var(--c-surface); color: var(--c-text); transition: border-color 0.25s; }
    .strip:hover { border-color: rgb(139 123 255 / 0.5); }
    .strip.shipped { --tone: #22d3ee; }
    .strip.pending { --tone: #fbbf24; }
    .strip img { width: 40px; height: 40px; object-fit: contain; border-radius: 9px; background: #fff; padding: 3px; }
    .txt { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .txt strong { font-size: 0.9rem; }
    .txt .muted { font-size: 0.8rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bar { width: 140px; height: 4px; border-radius: 4px; background: rgb(var(--ink) / 0.1); overflow: hidden; flex-shrink: 0; }
    .bar i { display: block; height: 100%; background: var(--tone); }
    .go { color: var(--t-violet); font-size: 0.86rem; white-space: nowrap; }
    .more { color: var(--t-violet); font-size: 0.84rem; padding-left: 8px; }
    @media (max-width: 640px) { .bar { display: none; } }
  `,
})
export class ForYou {
  private api = inject(OrderService);
  private orders = rxResource({ stream: () => this.api.mine() });
  private active = computed(() => (this.orders.value() ?? []).filter((o) => ['pending', 'processing', 'shipped'].includes(o.status)));
  protected live = computed(() => this.active().slice(0, 2));
  protected more = computed(() => this.active().length - this.live().length);

  protected title(o: Order) {
    const who = o.deliveryPartner && typeof o.deliveryPartner === 'object' ? o.deliveryPartner.name.split(' ')[0] : null;
    if (o.status === 'shipped') return who ? `Out for delivery · ${who} is bringing it` : 'Out for delivery';
    if (o.status === 'processing') return 'Being packed · arriving in 2–4 days';
    return o.paymentMethod === 'card' && !o.isPaid ? 'Waiting for payment · tap to pay' : 'Order placed';
  }

  protected progress(o: Order) {
    return { pending: 15, processing: 45, shipped: 78 }[o.status as 'pending'] ?? 100;
  }
}
