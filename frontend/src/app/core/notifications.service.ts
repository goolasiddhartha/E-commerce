import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './auth.service';
import { OrderService } from './order.service';
import { Order } from './models';

export interface OrderUpdate {
  id: string;
  orderId: string;
  icon: string;
  title: string;
  detail: string;
  at: string;
}

const short = (o: Order) => '#' + o._id.slice(-8).toUpperCase();
const partner = (o: Order) => (o.deliveryPartner && typeof o.deliveryPartner === 'object' ? o.deliveryPartner.name : null);

/**
 * Order updates for the customer's bell, built from their own orders' status history
 * (placed, paid, shipped with the delivery partner, failed attempts, delivered, cancelled).
 * "Unread" is anything newer than the last time they opened the bell.
 */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private orders = inject(OrderService);
  private auth = inject(AuthService);

  private readonly _updates = signal<OrderUpdate[]>([]);
  private readonly lastSeen = signal(0);
  /** Updates newer than this were unread when the bell was last opened (they keep a dot). */
  private readonly seenBefore = signal(0);
  readonly updates = this._updates.asReadonly();
  readonly unread = computed(() => this._updates().filter((u) => new Date(u.at).getTime() > this.lastSeen()).length);

  constructor() {
    // Load when a customer signs in (or the page opens already signed in).
    effect(() => {
      this.auth.user();
      untracked(() => this.load());
    });
    // Refresh on every store navigation so a delivery shows up without reloading the page.
    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => this.load());
  }

  private key() {
    return `shopcloud.seen.${this.auth.user()?._id}`;
  }

  load() {
    if (this.auth.role() !== 'customer') return this._updates.set([]);
    this.lastSeen.set(Number(localStorage.getItem(this.key())) || 0);
    this.orders.mine().subscribe({
      next: (orders) => this._updates.set(toUpdates(orders)),
      error: () => {},
    });
  }

  isNew(u: OrderUpdate) {
    return new Date(u.at).getTime() > this.seenBefore();
  }

  markSeen() {
    this.seenBefore.set(this.lastSeen());
    const now = Date.now();
    localStorage.setItem(this.key(), String(now));
    this.lastSeen.set(now);
  }
}

function toUpdates(orders: Order[]): OrderUpdate[] {
  const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const out: OrderUpdate[] = [];
  for (const o of orders) {
    const name = o.items[0]?.name + (o.items.length > 1 ? ` + ${o.items.length - 1} more` : '');
    o.statusHistory.forEach((h, i) => {
      if (new Date(h.at).getTime() < since) return;
      const base = { id: `${o._id}-${i}`, orderId: o._id, at: h.at };
      if (h.status === 'pending') out.push({ ...base, icon: '🧾', title: `Order ${short(o)} placed`, detail: name });
      else if (h.status === 'processing')
        out.push({ ...base, icon: '📦', title: h.note === 'Payment received' ? `Payment received for ${short(o)}` : `Order ${short(o)} confirmed`, detail: 'We are packing it now' });
      else if (h.status === 'shipped' && h.note?.startsWith('Delivery attempt failed'))
        out.push({ ...base, icon: '⚠️', title: `We couldn't deliver ${short(o)}`, detail: h.note.replace('Delivery attempt failed: ', '') });
      else if (h.status === 'shipped')
        out.push({ ...base, icon: '🛵', title: `${short(o)} is out for delivery`, detail: partner(o) ? `${partner(o)} is delivering it` : name });
      else if (h.status === 'delivered') out.push({ ...base, icon: '✅', title: `${short(o)} was delivered`, detail: name });
      else if (h.status === 'cancelled') out.push({ ...base, icon: '✖️', title: `${short(o)} was cancelled`, detail: h.note ?? '' });
    });
  }
  return out.sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 12);
}
