import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, map, of } from 'rxjs';
import { ProductCard } from '../shared/product-card';
import { flyToCart } from '../motion/fly-to-cart';
import { CatalogService } from '../core/catalog.service';
import { CartService } from '../core/cart.service';
import { WishlistService } from '../core/wishlist.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Stars } from '../shared/stars';

@Component({
  selector: 'app-product-detail',
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink, Stars, ProductCard],
  template: `
    <div class="container page">
      @if (product.isLoading() && !product.value()) {
        <div class="detail"><div class="skeleton" style="aspect-ratio: 1"></div><div class="stack"><div class="skeleton" style="height: 40px; width: 60%"></div><div class="skeleton" style="height: 24px; width: 30%"></div><div class="skeleton" style="height: 160px"></div></div></div>
      } @else if (product.error()) {
        <div class="empty card">
          <h3>Product not found</h3>
          <p>It may have been removed or is no longer available.</p>
          <a routerLink="/shop" class="btn">Back to shop</a>
        </div>
      } @else if (product.value(); as p) {
        <nav class="crumbs small muted">
          <a routerLink="/">Home</a> / <a routerLink="/shop" [queryParams]="{ category: p.category.slug }">{{ p.category.name }}</a> /
          <span>{{ p.name }}</span>
        </nav>

        <div class="detail">
          <div class="gallery">
            <div class="main-img photo" (pointermove)="zoom($event)" data-cursor="Zoom">
              @if (activeImage()) {
                @for (src of [activeImage()]; track src) {
                  <img #mainImg [src]="src" [alt]="p.name" />
                }
              } @else {
                <div class="noimg">No image</div>
              }
            </div>
            @if (p.images.length > 1) {
              <div class="thumbs">
                @for (img of p.images; track img; let i = $index) {
                  <button class="photo" [class.active]="i === imageIndex()" (click)="imageIndex.set(i)" [attr.aria-label]="'Image ' + (i + 1)">
                    <img [src]="img" alt="" />
                  </button>
                }
              </div>
            }
          </div>

          <div class="info">
            <div class="eyebrow">{{ p.brand }} · {{ p.category.name }}</div>
            <h1>{{ p.name }}</h1>
            <app-stars [rating]="p.rating" [count]="p.numReviews" />

            <div class="price-big">
              {{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}
              @if (p.compareAtPrice && p.compareAtPrice > p.price) {
                <span class="price-old">{{ p.compareAtPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                <span class="badge danger">Save {{ p.compareAtPrice - p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
              }
            </div>

            @if (p.countInStock === 0) {
              <span class="badge danger">Out of stock</span>
            } @else if (p.countInStock <= 5) {
              <span class="badge pending">Only {{ p.countInStock }} left</span>
            } @else {
              <span class="badge success">In stock</span>
            }

            <p class="desc">{{ p.description }}</p>

            @if (p.countInStock > 0) {
              <div class="row buy">
                <div class="qty">
                  <button (click)="qty.set(qty() - 1)" [disabled]="qty() <= 1" aria-label="Decrease quantity">−</button>
                  <span>{{ qty() }}</span>
                  <button (click)="qty.set(qty() + 1)" [disabled]="qty() >= p.countInStock" aria-label="Increase quantity">+</button>
                </div>
                <button class="btn btn-lg grow" (click)="addToCart()" [disabled]="busy()" data-magnetic="0.12">Add to cart</button>
              </div>
              <button class="btn btn-outline btn-block mt" (click)="buyNow()" [disabled]="busy()">Buy now</button>
            }
            <button class="save" [class.on]="wishlist.has(p._id)" (click)="wishlist.toggle(p)" [attr.aria-pressed]="wishlist.has(p._id)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
              @if (wishlist.has(p._id)) { Saved to your wishlist } @else { Save to wishlist }
            </button>

            <div class="perks">
              <div><span>🚚</span><div><strong>Free delivery</strong><small>On orders over ₹999 · 2–4 days</small></div></div>
              <div><span>🛡️</span><div><strong>Brand warranty</strong><small>Genuine product with GST invoice</small></div></div>
              <div><span>↩️</span><div><strong>Cancel anytime</strong><small>Before your order ships</small></div></div>
            </div>
          </div>
        </div>

        @if (related(); as items) {
          @if (items.length) {
            <section class="related">
              <div class="row-between" data-reveal><h2>You may also like</h2><a [routerLink]="['/shop']" [queryParams]="{ category: p.category.slug }">More {{ p.category.name }} →</a></div>
              <div class="grid-products" data-stagger>
                @for (r of items; track r._id) { <app-product-card [product]="r" /> }
              </div>
            </section>
          }
        }

        <section class="reviews">
          <h2 data-reveal>Customer reviews</h2>
          <div class="reviews-grid">
            <div>
              @for (r of p.reviews; track r._id) {
                <div class="review card" data-reveal>
                  <div class="row-between">
                    <strong>{{ r.name }}</strong>
                    <span class="muted small">{{ r.createdAt | date: 'mediumDate' }}</span>
                  </div>
                  <app-stars [rating]="r.rating" />
                  <p>{{ r.comment }}</p>
                  @if (auth.user()?._id === r.user || auth.isAdmin()) {
                    <button class="btn btn-ghost btn-sm" (click)="deleteReview(r._id)">Delete</button>
                  }
                </div>
              } @empty {
                <p class="muted">No reviews yet. Be the first to review this product!</p>
              }
            </div>

            <div class="card review-form">
              @if (auth.isLoggedIn()) {
                <h3>{{ myReview() ? 'Update your review' : 'Write a review' }}</h3>
                <form (ngSubmit)="submitReview()">
                  <div class="field">
                    <label for="rating">Rating</label>
                    <select id="rating" class="input" name="rating" [(ngModel)]="reviewRating">
                      <option [ngValue]="5">5 — Excellent</option>
                      <option [ngValue]="4">4 — Good</option>
                      <option [ngValue]="3">3 — Average</option>
                      <option [ngValue]="2">2 — Poor</option>
                      <option [ngValue]="1">1 — Terrible</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="comment">Comment</label>
                    <textarea id="comment" class="input" name="comment" [(ngModel)]="reviewComment" maxlength="1000" required></textarea>
                  </div>
                  <button class="btn btn-block" type="submit" [disabled]="!reviewComment().trim() || busy()">Submit review</button>
                </form>
              } @else {
                <p><a routerLink="/login" [queryParams]="{ returnUrl: '/product/' + p.slug }">Log in</a> to write a review.</p>
              }
            </div>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .save { display: inline-flex; align-items: center; gap: 8px; margin-top: 14px; background: none; border: 0; color: var(--c-text-2); font: inherit; font-weight: 500; cursor: pointer; padding: 6px 0; }
    .save svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
    .save:hover { color: var(--c-strong); }
    .save.on { color: #ff5c8a; }
    .save.on svg { fill: currentColor; }
    .crumbs { margin-bottom: 22px; }
    .crumbs a { color: var(--c-muted); }
    .crumbs a:hover { color: var(--c-strong); }
    .detail { display: grid; grid-template-columns: 1.05fr 1fr; gap: 48px; align-items: start; }
    .gallery { position: sticky; top: 130px; animation: rise 1s var(--ease) both; }
    @keyframes rise { from { opacity: 0; transform: translateY(30px) scale(0.98); filter: blur(8px); } }
    .main-img { position: relative; aspect-ratio: 1; border-radius: 28px; overflow: hidden; padding: 40px; box-shadow: 0 40px 80px -40px rgb(139 123 255 / 0.5); }
    .main-img img { width: 100%; height: 100%; object-fit: contain; transition: transform 0.5s var(--ease); transform-origin: var(--zx, 50%) var(--zy, 50%); animation: swap 0.7s var(--ease); }
    .main-img:hover img { transform: scale(1.7); }
    @keyframes swap { from { opacity: 0; transform: scale(0.94); } }
    .noimg { display: grid; place-items: center; height: 100%; color: #64748b; }
    .thumbs { display: flex; gap: 12px; margin-top: 14px; }
    .thumbs button { width: 78px; height: 78px; padding: 6px; border: 2px solid transparent; border-radius: 16px; overflow: hidden; cursor: pointer; opacity: 0.6; transition: opacity 0.3s, border-color 0.3s, transform 0.4s var(--ease); }
    .thumbs button:hover { opacity: 1; transform: translateY(-3px); }
    .thumbs button.active { border-color: var(--c-primary); opacity: 1; box-shadow: 0 0 0 4px rgb(139 123 255 / 0.2); }
    .thumbs img { width: 100%; height: 100%; object-fit: contain; }
    .info { animation: rise 1s 0.12s var(--ease) both; }
    .info h1 { font-size: clamp(2rem, 3.4vw, 3rem); margin: 12px 0 10px; line-height: 1.05; }
    .price-big { font-family: var(--font-display); font-size: 2.3rem; font-weight: 650; margin: 20px 0 12px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .desc { color: var(--c-text-2); margin: 20px 0 26px; white-space: pre-line; font-size: 1.02rem; }
    .buy { flex-wrap: nowrap; }
    .perks { margin-top: 28px; display: grid; gap: 10px; }
    .perks > div { display: flex; gap: 14px; align-items: center; padding: 14px 16px; border-radius: 16px; background: var(--c-surface); border: 1px solid var(--c-border); }
    .perks > div > span { font-size: 1.3rem; }
    .perks strong { display: block; font-size: 0.92rem; }
    .perks small { color: var(--c-muted); }
    .related { margin-top: 80px; }
    .related h2 { margin: 0; }
    .related .row-between { margin-bottom: 22px; }
    .reviews { margin-top: 72px; }
    .reviews-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 24px; align-items: start; }
    .review { margin-bottom: 12px; padding: 18px; }
    .review p { margin: 8px 0 0; color: var(--c-text-2); }
    .review-form { position: sticky; top: 130px; }
    @media (max-width: 860px) {
      .detail, .reviews-grid { grid-template-columns: 1fr; }
      .gallery, .review-form { position: static; }
    }
  `,
})
export class ProductDetailPage {
  readonly slug = input.required<string>();

  private catalog = inject(CatalogService);
  private cart = inject(CartService);
  protected wishlist = inject(WishlistService);
  private toast = inject(ToastService);
  private router = inject(Router);
  protected auth = inject(AuthService);

  protected product = rxResource({
    params: () => this.slug(),
    stream: ({ params }) => this.catalog.product(params),
  });

  protected imageIndex = signal(0);
  protected qty = signal(1);
  protected busy = signal(false);
  protected reviewRating = signal(5);
  protected reviewComment = signal('');

  private mainImg = viewChild<ElementRef<HTMLImageElement>>('mainImg');
  protected related = rxResource({
    params: () => this.product.value(),
    stream: ({ params: p }) =>
      p ? this.catalog.products({ category: p.category.slug, limit: 5 }).pipe(map((r) => r.items.filter((x) => x._id !== p._id).slice(0, 4))) : of([]),
  }).value;

  protected zoom(e: PointerEvent) {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--zx', `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty('--zy', `${((e.clientY - r.top) / r.height) * 100}%`);
  }

  protected activeImage = computed(() => this.product.value()?.images[this.imageIndex()] ?? null);
  protected myReview = computed(() => this.product.value()?.reviews?.find((r) => r.user === this.auth.user()?._id));

  constructor() {
    effect(() => {
      this.slug();
      this.imageIndex.set(0);
      this.qty.set(1);
    });
    effect(() => {
      const mine = this.myReview();
      if (mine) {
        this.reviewRating.set(mine.rating);
        this.reviewComment.set(mine.comment);
      }
    });
  }

  protected async addToCart(): Promise<boolean> {
    const p = this.product.value();
    if (!p) return false;
    this.busy.set(true);
    try {
      flyToCart(this.mainImg()?.nativeElement);
      await this.cart.add(p, this.qty());
      this.toast.success(`${p.name} added to cart`);
      return true;
    } catch (e) {
      this.toast.error(e);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  protected async buyNow() {
    if (await this.addToCart()) this.router.navigateByUrl('/cart');
  }

  protected async submitReview() {
    const p = this.product.value();
    if (!p) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.catalog.addReview(p._id, this.reviewRating(), this.reviewComment().trim()));
      this.toast.success('Thanks for your review!');
      this.product.reload();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  protected async deleteReview(reviewId: string) {
    const p = this.product.value();
    if (!p || !confirm('Delete this review?')) return;
    try {
      await firstValueFrom(this.catalog.deleteReview(p._id, reviewId));
      this.reviewComment.set('');
      this.reviewRating.set(5);
      this.toast.success('Review deleted');
      this.product.reload();
    } catch (e) {
      this.toast.error(e);
    }
  }
}
