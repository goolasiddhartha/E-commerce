import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { CatalogService } from '../core/catalog.service';
import { ProductQuery } from '../core/models';
import { ProductCard } from '../shared/product-card';
import { Pager } from '../shared/pager';
import { ForYou } from '../shared/for-you';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-shop',
  imports: [FormsModule, ProductCard, Pager, ForYou],
  template: `
    <div class="container page">
      @if (showForYou()) { <app-for-you /> }
      <div class="page-head shop-head">
        <div>
          <span class="eyebrow">ShopCloud store</span>
          @for (h of [heading()]; track h) { <h1 class="title">{{ h }}</h1> }
          @if (products.value(); as r) {
            <span class="muted count">{{ r.total }} {{ r.total === 1 ? 'product' : 'products' }}</span>
          }
        </div>
        <label class="row">
          <span class="muted small">Sort by</span>
          <select class="input sort" [ngModel]="sort() || 'newest'" (ngModelChange)="update({ sort: $event })">
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="rating">Top rated</option>
            <option value="name">Name A–Z</option>
          </select>
        </label>
      </div>

      <div class="layout">
        <aside class="filters card" data-reveal>
          <h3>Categories</h3>
          <button class="cat" [class.active]="!category()" (click)="update({ category: null })">All products</button>
          @for (c of categories(); track c._id) {
            <button class="cat" [class.active]="category() === c.slug" (click)="update({ category: c.slug })">
              {{ c.name }} <span class="muted small">{{ c.productCount }}</span>
            </button>
          }

          <h3 class="mt">Price</h3>
          <form class="price-row" (ngSubmit)="update({ minPrice: min(), maxPrice: max() })">
            <input class="input" type="number" min="0" placeholder="Min" name="min" [ngModel]="min()" (ngModelChange)="min.set($event)" aria-label="Minimum price" />
            <span>–</span>
            <input class="input" type="number" min="0" placeholder="Max" name="max" [ngModel]="max()" (ngModelChange)="max.set($event)" aria-label="Maximum price" />
            <button class="btn btn-sm" type="submit">Go</button>
          </form>

          <h3 class="mt">Availability</h3>
          <label class="checkbox">
            <input type="checkbox" [checked]="inStock() === 'true'" (change)="update({ inStock: $any($event.target).checked || null })" />
            In stock only
          </label>
          <label class="checkbox mt">
            <input type="checkbox" [checked]="featured() === 'true'" (change)="update({ featured: $any($event.target).checked || null })" />
            Featured only
          </label>

          @if (hasFilters()) {
            <button class="btn btn-outline btn-sm btn-block mt" (click)="reset()">Clear all filters</button>
          }
        </aside>

        <section>
          @if (q()) {
            <div class="alert">Showing results for “<strong>{{ q() }}</strong>”</div>
          }
          @if (products.isLoading() && !products.value()) {
            <div class="grid-products">@for (i of [1, 2, 3, 4, 5, 6]; track i) { <div class="skeleton" style="height: 380px"></div> }</div>
          } @else if (products.error()) {
            <div class="alert error">Could not load products. Is the API running?</div>
          } @else if (products.value(); as r) {
            @if (r.items.length) {
              <div class="grid-products" [class.dim]="products.isLoading()" data-stagger>
                @for (p of r.items; track p._id) {
                  <app-product-card [product]="p" />
                }
              </div>
              <app-pager [page]="r.page" [pages]="r.pages" (pageChange)="update({ page: $event }, false)" />
            } @else {
              <div class="empty card">
                <h3>No products found</h3>
                <p>Try a different search or clear the filters.</p>
                <button class="btn btn-outline" (click)="reset()">Clear filters</button>
              </div>
            }
          }
        </section>
      </div>
    </div>
  `,
  styles: `
    .shop-head { margin-bottom: 30px; }
    .title { font-size: clamp(2.2rem, 4.4vw, 3.6rem); margin: 10px 0 4px; animation: title-in 0.9s var(--ease) both; }
    @keyframes title-in { from { opacity: 0; transform: translateY(20px); filter: blur(8px); } }
    .count { font-size: 0.95rem; }
    .layout { display: grid; grid-template-columns: 260px 1fr; gap: 28px; align-items: start; }
    .filters { position: sticky; top: 130px; padding: 20px; }
    .filters h3 { font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.14em; color: var(--c-muted); margin-bottom: 10px; font-family: var(--font); }
    .cat { position: relative; display: flex; justify-content: space-between; width: 100%; text-align: left; background: none; border: 0; padding: 9px 12px; border-radius: 12px; cursor: pointer; font: inherit; color: var(--c-text-2); transition: background 0.3s, color 0.3s, padding 0.4s var(--ease); }
    .cat:hover { background: var(--c-surface-2); color: var(--c-strong); padding-left: 16px; }
    .cat.active { background: var(--c-primary-50); color: var(--c-strong); font-weight: 600; }
    .cat.active::before { content: ''; position: absolute; left: 0; top: 25%; bottom: 25%; width: 3px; border-radius: 3px; background: var(--grad); }
    .price-row { display: flex; gap: 6px; align-items: center; }
    .price-row .input { padding: 8px 10px; min-width: 0; }
    .sort { width: auto; padding: 9px 14px; border-radius: 999px; }
    .dim { opacity: 0.45; filter: blur(2px); transition: opacity 0.3s, filter 0.3s; }
    @media (max-width: 860px) {
      .layout { grid-template-columns: 1fr; }
      .filters { position: static; }
    }
  `,
})
export class ShopPage {
  private catalog = inject(CatalogService);
  private router = inject(Router);

  // Bound from query params via withComponentInputBinding()
  readonly q = input<string>();
  readonly category = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();
  readonly minPrice = input<string>();
  readonly maxPrice = input<string>();
  readonly inStock = input<string>();
  readonly featured = input<string>();

  protected min = signal<number | null>(null);
  protected max = signal<number | null>(null);

  protected categories = toSignal(this.catalog.categories(), { initialValue: [] });

  private query = computed<ProductQuery>(() => ({
    q: this.q(),
    category: this.category(),
    sort: this.sort(),
    page: Number(this.page()) || 1,
    minPrice: this.minPrice() ? Number(this.minPrice()) : null,
    maxPrice: this.maxPrice() ? Number(this.maxPrice()) : null,
    inStock: this.inStock() === 'true',
    featured: this.featured() === 'true',
    limit: 12,
  }));

  protected products = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.catalog.products(params),
  });

  protected heading = computed(() => {
    const slug = this.category();
    return this.categories().find((c) => c.slug === slug)?.name ?? (this.featured() === 'true' ? 'Featured' : 'All products');
  });

  private auth = inject(AuthService);
  // Personal panel for customers on the plain first page of the shop (not for admins previewing the store).
  protected showForYou = computed(() => this.auth.role() === 'customer' && !this.hasFilters() && (Number(this.page()) || 1) === 1);

  protected hasFilters = computed(
    () => !!(this.q() || this.category() || this.minPrice() || this.maxPrice() || this.inStock() || this.featured())
  );

  constructor() {
    effect(() => {
      this.min.set(this.minPrice() ? Number(this.minPrice()) : null);
      this.max.set(this.maxPrice() ? Number(this.maxPrice()) : null);
    });
  }

  protected update(params: Record<string, unknown>, resetPage = true) {
    const queryParams: Record<string, unknown> = { ...params };
    for (const k of Object.keys(queryParams)) if (queryParams[k] === '' || queryParams[k] === undefined) queryParams[k] = null;
    if (resetPage) queryParams['page'] = null;
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  }

  protected reset() {
    this.router.navigate([], { queryParams: {} });
  }
}
