import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { WishlistService } from '../core/wishlist.service';
import { CartService } from '../core/cart.service';
import { ToastService } from '../core/toast.service';
import { Product } from '../core/models';
import { flyToCart } from '../motion/fly-to-cart';

@Component({
  selector: 'app-wishlist',
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div class="container page narrow">
      <nav class="crumbs"><a routerLink="/account">My account</a> / Wishlist</nav>
      <div class="page-head">
        <div>
          <h1>Wishlist</h1>
          <span class="muted">Things you saved for later. Prices and stock are live.</span>
        </div>
        @if (items().length > 1) {
          <span class="total">{{ items().length }} items · {{ total() | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
        }
      </div>

      @if (list.isLoading() && !list.value()) {
        @for (i of [1, 2, 3]; track i) { <div class="skeleton row-sk"></div> }
      } @else if (items().length) {
        <div class="rows">
          @for (p of items(); track p._id) {
            <article class="item">
              <a [routerLink]="['/product', p.slug]" class="photo thumb"><img #img [src]="p.images[0]" [alt]="p.name" /></a>
              <div class="info">
                <span class="meta">{{ p.brand }} · {{ p.category.name }}</span>
                <a [routerLink]="['/product', p.slug]" class="name">{{ p.name }}</a>
                <div class="price">
                  {{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}
                  @if (p.compareAtPrice && p.compareAtPrice > p.price) {
                    <s>{{ p.compareAtPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</s>
                    <span class="off">Save {{ p.compareAtPrice - p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  }
                </div>
                @if (p.countInStock === 0) {
                  <span class="stock out">Out of stock · we'll keep it here for you</span>
                } @else if (p.countInStock <= 5) {
                  <span class="stock low">Only {{ p.countInStock }} left. Order soon</span>
                } @else {
                  <span class="stock ok">In stock · delivery in 2–4 days</span>
                }
              </div>
              <div class="actions">
                <button class="btn" (click)="moveToCart(p, img)" [disabled]="p.countInStock === 0 || busy() === p._id">Move to cart</button>
                <button class="btn btn-ghost" (click)="remove(p)">Remove</button>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="empty card">
          <div class="big">♡</div>
          <h3>Your wishlist is empty</h3>
          <p class="muted">Tap the heart on any product to save it here and come back to it later.</p>
          <a routerLink="/shop" class="btn">Browse products</a>
        </div>
      }
    </div>
  `,
  styles: `
    .narrow { max-width: 900px; }
    .crumbs { color: var(--c-muted); font-size: 0.85rem; margin-bottom: 8px; }
    .crumbs a { color: var(--t-violet); }
    .total { color: var(--c-muted); }
    .rows { display: flex; flex-direction: column; gap: 12px; }
    .row-sk { height: 132px; margin-bottom: 12px; border-radius: 18px; }
    .item { display: grid; grid-template-columns: 108px 1fr auto; gap: 18px; align-items: center; padding: 12px; border-radius: 18px; border: 1px solid var(--c-border); background: var(--c-surface); }
    .thumb { width: 108px; height: 108px; border-radius: 14px; overflow: hidden; display: block; }
    .thumb img { width: 100%; height: 100%; object-fit: contain; }
    .info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .meta { color: var(--c-muted); font-size: 0.78rem; }
    .name { color: var(--c-text); font-weight: 600; font-size: 1.02rem; }
    .name:hover { color: var(--c-strong); text-decoration: underline; }
    .price { font-weight: 700; font-size: 1.05rem; display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
    .price s { color: var(--c-muted); font-weight: 400; font-size: 0.85rem; }
    .off { color: var(--c-success); font-size: 0.8rem; font-weight: 600; }
    .stock { font-size: 0.82rem; }
    .stock.ok { color: var(--c-success); }
    .stock.low { color: var(--t-amber); }
    .stock.out { color: var(--c-muted); }
    .actions { display: flex; flex-direction: column; gap: 6px; }
    .empty { text-align: center; padding: 48px 24px; }
    .big { font-size: 3rem; color: #ff5c8a; line-height: 1; margin-bottom: 8px; }
    @media (max-width: 640px) {
      .item { grid-template-columns: 84px 1fr; }
      .thumb { width: 84px; height: 84px; }
      .actions { grid-column: 1 / -1; flex-direction: row; }
      .actions .btn { flex: 1; }
    }
  `,
})
export class WishlistPage {
  private wishlist = inject(WishlistService);
  private cart = inject(CartService);
  private toast = inject(ToastService);

  protected list = rxResource({ stream: () => this.wishlist.list().pipe(map((r) => r.items)) });
  /** Hide removed items right away instead of waiting for a reload. */
  private removed = signal<ReadonlySet<string>>(new Set());
  protected items = computed(() => (this.list.value() ?? []).filter((p) => !this.removed().has(p._id)));
  protected total = computed(() => this.items().reduce((sum, p) => sum + p.price, 0));
  protected busy = signal<string | null>(null);

  protected async moveToCart(p: Product, img: HTMLImageElement) {
    this.busy.set(p._id);
    try {
      flyToCart(img);
      await this.cart.add(p, 1);
      await this.wishlist.toggle(p, true);
      this.hide(p);
      this.toast.success(`${p.name} moved to your cart`);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(null);
    }
  }

  protected async remove(p: Product) {
    this.hide(p);
    await this.wishlist.toggle(p);
  }

  private hide(p: Product) {
    this.removed.update((s) => new Set(s).add(p._id));
  }
}
