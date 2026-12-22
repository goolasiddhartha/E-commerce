import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { CatalogService } from '../core/catalog.service';
import { OrderService } from '../core/order.service';
import { ProductCard } from '../shared/product-card';

const STATUS_TEXT: Record<string, string> = {
  pending: 'Waiting for payment confirmation',
  processing: 'Being packed at our warehouse',
  shipped: 'On its way to you',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProductCard, CurrencyPipe, DatePipe],
  template: `
    <section class="hero">
      <div class="container hero-inner">
        <div>
          <span class="eyebrow">{{ greeting() }}, {{ firstName() }} 👋</span>
          <h1>The latest tech,<br />at prices that make sense.</h1>
          <p>Smartphones, laptops, tablets and audio from Apple, Samsung, Dell, Asus and more. Free shipping on orders over ₹999.</p>
          <div class="row">
            <a routerLink="/shop" class="btn btn-lg">Shop all products</a>
            <a href="#deals" class="btn btn-lg btn-outline">Today's deals</a>
          </div>
          <div class="stats">
            <div><strong>{{ total() ?? '—' }}</strong><span>products</span></div>
            <div><strong>{{ categories()?.length ?? '—' }}</strong><span>categories</span></div>
            <div><strong>2–4 days</strong><span>delivery</span></div>
          </div>
        </div>
        @if (heroItems(); as items) {
          <div class="hero-art">
            @for (p of items; track p._id; let i = $index) {
              <a class="float f{{ i }}" [routerLink]="['/product', p.slug]" [title]="p.name">
                <img [src]="p.images[0]" [alt]="p.name" />
                <span>{{ p.name }}</span>
                <b>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</b>
              </a>
            }
          </div>
        }
      </div>
    </section>

    <div class="container page">
      @if (lastOrder(); as o) {
        <a class="track card" [routerLink]="['/orders', o._id]">
          <img [src]="o.items[0].image" alt="" />
          <div class="grow">
            <div class="muted small">Your latest order · {{ o.createdAt | date: 'MMM d, y' }} · {{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
            <strong>{{ o.items[0].name }}@if (o.items.length > 1) { <span class="muted"> + {{ o.items.length - 1 }} more</span> }</strong>
            <div class="small">{{ statusText(o.status) }}</div>
          </div>
          <span class="badge" [class]="o.status">{{ o.status }}</span>
          <span class="go">Track order →</span>
        </a>
      }

      <section class="mb">
        <div class="row-between mb">
          <h2>Shop by category</h2>
          <a routerLink="/shop">View all →</a>
        </div>
        @if (categories(); as cats) {
          <div class="cats">
            @for (c of cats; track c._id) {
              <a class="cat" [routerLink]="['/shop']" [queryParams]="{ category: c.slug }">
                <img [src]="c.image" [alt]="c.name" loading="lazy" />
                <strong>{{ c.name }}</strong>
                <span class="muted small">{{ c.productCount }} products</span>
              </a>
            }
          </div>
        } @else {
          <div class="spinner"></div>
        }
      </section>

      <section class="section" id="deals">
        <div class="deals-head">
          <div>
            <h2>Today's deals</h2>
            <p class="muted">Limited-time prices on popular devices</p>
          </div>
          <a routerLink="/shop" [queryParams]="{ sort: 'price_desc' }">See all →</a>
        </div>
        @if (deals(); as items) {
          <div class="grid-products">
            @for (p of items; track p._id) {
              <app-product-card [product]="p" />
            }
          </div>
        } @else {
          <div class="spinner"></div>
        }
      </section>

      <section class="perks">
        <div class="perk"><span class="ico">🚚</span><div><strong>Free shipping</strong><span class="muted">On orders over ₹999</span></div></div>
        <div class="perk"><span class="ico">🔒</span><div><strong>Secure checkout</strong><span class="muted">Card or cash on delivery</span></div></div>
        <div class="perk"><span class="ico">📦</span><div><strong>Order tracking</strong><span class="muted">Follow every step</span></div></div>
        <div class="perk"><span class="ico">↩️</span><div><strong>Easy cancellation</strong><span class="muted">Any time before shipping</span></div></div>
      </section>

      <section class="section">
        <div class="row-between mb">
          <h2>Featured products</h2>
          <a routerLink="/shop" [queryParams]="{ featured: true }">See more →</a>
        </div>
        @if (featured(); as items) {
          <div class="grid-products">
            @for (p of items; track p._id) {
              <app-product-card [product]="p" />
            }
          </div>
        } @else {
          <div class="spinner"></div>
        }
      </section>

      <section class="section">
        <div class="row-between mb">
          <h2>Top rated by customers</h2>
          <a routerLink="/shop" [queryParams]="{ sort: 'rating' }">See more →</a>
        </div>
        @if (topRated(); as items) {
          <div class="grid-products">
            @for (p of items; track p._id) {
              <app-product-card [product]="p" />
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .hero { background: radial-gradient(circle at 90% 20%, #cffafe 0, transparent 35%), linear-gradient(120deg, #eef2ff 0%, #f5f3ff 55%, #ecfeff 100%); padding: 56px 0 64px; overflow: hidden; }
    .hero-inner { display: grid; grid-template-columns: 1.1fr 1fr; gap: 40px; align-items: center; }
    .hero h1 { font-size: 2.7rem; margin: 14px 0; letter-spacing: -0.03em; line-height: 1.12; }
    .hero p { color: #475569; font-size: 1.08rem; max-width: 520px; margin-bottom: 24px; }
    .eyebrow { display: inline-block; background: #fff; color: var(--c-primary); font-weight: 700; font-size: 0.85rem; padding: 6px 14px; border-radius: 999px; box-shadow: var(--shadow-sm); }
    .stats { display: flex; gap: 32px; margin-top: 28px; }
    .stats div { display: flex; flex-direction: column; }
    .stats strong { font-size: 1.35rem; }
    .stats span { color: var(--c-muted); font-size: 0.85rem; }
    .hero-art { position: relative; height: 380px; }
    .float { position: absolute; background: #fff; border-radius: 20px; box-shadow: 0 20px 45px rgb(30 27 75 / 0.14); padding: 14px; display: flex; flex-direction: column; color: var(--c-text); text-decoration: none !important; transition: transform 0.25s; }
    .float:hover { transform: translateY(-4px) rotate(0deg) !important; }
    .float img { width: 100%; aspect-ratio: 1; object-fit: contain; }
    .float span { font-size: 0.8rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .float b { color: var(--c-primary); font-size: 0.9rem; }
    .f0 { width: 230px; left: 8%; top: 20px; transform: rotate(-4deg); z-index: 2; }
    .f1 { width: 180px; right: 4%; top: 0; transform: rotate(5deg); }
    .f2 { width: 170px; right: 16%; bottom: 0; transform: rotate(-2deg); z-index: 3; }
    .track { display: flex; align-items: center; gap: 16px; padding: 14px 18px; margin-bottom: 32px; color: var(--c-text); text-decoration: none !important; border-left: 4px solid var(--c-primary); }
    .track:hover { box-shadow: var(--shadow); }
    .track img { width: 56px; height: 56px; object-fit: contain; background: #fff; border-radius: 10px; border: 1px solid var(--c-border); }
    .track .grow { flex: 1; min-width: 0; }
    .go { color: var(--c-primary); font-weight: 600; white-space: nowrap; }
    .section { margin-top: 44px; }
    .deals-head { display: flex; align-items: end; justify-content: space-between; margin-bottom: 16px; }
    .deals-head h2 { margin-bottom: 2px; }
    .deals-head p { margin: 0; }
    .cats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; }
    .cat { background: #fff; border: 1px solid var(--c-border); border-radius: var(--radius); padding: 16px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 2px; color: var(--c-text); text-decoration: none !important; transition: box-shadow 0.2s, transform 0.2s; }
    .cat:hover { box-shadow: var(--shadow); transform: translateY(-2px); }
    .cat img { width: 100%; aspect-ratio: 1; object-fit: contain; margin-bottom: 8px; transition: transform 0.3s; }
    .cat:hover img { transform: scale(1.05); }
    .perks { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-top: 44px; }
    .perk { background: #fff; border: 1px solid var(--c-border); border-radius: var(--radius); padding: 18px; display: flex; gap: 14px; align-items: center; }
    .perk div { display: flex; flex-direction: column; }
    .ico { font-size: 1.6rem; width: 48px; height: 48px; border-radius: 12px; background: var(--c-primary-50); display: grid; place-items: center; }
    @media (max-width: 960px) {
      .hero-inner { grid-template-columns: 1fr; }
      .hero-art { display: none; }
      .hero h1 { font-size: 2rem; }
      .cats { grid-template-columns: repeat(3, 1fr); }
      .perks { grid-template-columns: 1fr 1fr; }
      .go { display: none; }
    }
    @media (max-width: 560px) {
      .cats { grid-template-columns: 1fr 1fr; }
      .perks { grid-template-columns: 1fr; }
      .stats { gap: 20px; }
    }
  `,
})
export class HomePage {
  private catalog = inject(CatalogService);
  private auth = inject(AuthService);

  protected firstName = computed(() => this.auth.user()?.name.split(' ')[0] ?? 'there');
  protected greeting = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  });

  protected categories = toSignal(this.catalog.categories());
  private all = toSignal(this.catalog.products({ limit: 50, sort: 'rating' }));
  protected total = computed(() => this.all()?.total);
  protected featured = computed(() => this.all()?.items.filter((p) => p.featured).slice(0, 8));
  protected topRated = computed(() => this.all()?.items.filter((p) => !p.featured).slice(0, 4));
  protected deals = computed(() =>
    this.all()
      ?.items.filter((p) => p.compareAtPrice && p.compareAtPrice > p.price && p.countInStock > 0)
      .sort((a, b) => b.compareAtPrice! / b.price - a.compareAtPrice! / a.price)
      .slice(0, 4)
  );
  protected heroItems = computed(() => {
    const items = this.featured();
    if (!items?.length) return null;
    const by = (n: string) => items.find((p) => p.name.includes(n));
    return [...new Set([by('MacBook'), by('iPhone'), by('AirPods'), ...items].filter((p) => !!p))].slice(0, 3);
  });

  protected lastOrder = toSignal(
    inject(OrderService)
      .mine()
      .pipe(
        map((orders) => orders.find((o) => o.status !== 'cancelled') ?? null),
        catchError(() => of(null))
      )
  );

  protected statusText(status: string) {
    return STATUS_TEXT[status] ?? status;
  }
}
