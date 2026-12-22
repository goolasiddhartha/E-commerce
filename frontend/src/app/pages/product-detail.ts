import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { CatalogService } from '../core/catalog.service';
import { CartService } from '../core/cart.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Stars } from '../shared/stars';

@Component({
  selector: 'app-product-detail',
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink, Stars],
  template: `
    <div class="container page">
      @if (product.isLoading() && !product.value()) {
        <div class="spinner"></div>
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
            <div class="main-img">
              @if (activeImage()) {
                <img [src]="activeImage()" [alt]="p.name" />
              } @else {
                <div class="noimg">No image</div>
              }
            </div>
            @if (p.images.length > 1) {
              <div class="thumbs">
                @for (img of p.images; track img; let i = $index) {
                  <button [class.active]="i === imageIndex()" (click)="imageIndex.set(i)" [attr.aria-label]="'Image ' + (i + 1)">
                    <img [src]="img" alt="" />
                  </button>
                }
              </div>
            }
          </div>

          <div class="info">
            <div class="muted small upper">{{ p.brand }}</div>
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
                <button class="btn btn-lg grow" (click)="addToCart()" [disabled]="busy()">Add to cart</button>
              </div>
              <button class="btn btn-outline btn-block mt" (click)="buyNow()" [disabled]="busy()">Buy now</button>
            }

            <ul class="perks small muted">
              <li>Free shipping on orders over ₹999</li>
              <li>Cancel any time before your order ships</li>
              <li>Category: {{ p.category.name }}</li>
            </ul>
          </div>
        </div>

        <section class="reviews">
          <h2>Customer reviews</h2>
          <div class="reviews-grid">
            <div>
              @for (r of p.reviews; track r._id) {
                <div class="review card">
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
    .crumbs { margin-bottom: 18px; }
    .detail { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
    .main-img { aspect-ratio: 1; border-radius: var(--radius); overflow: hidden; background: #fff; padding: 24px; border: 1px solid var(--c-border); }
    .main-img img { width: 100%; height: 100%; object-fit: contain; }
    .noimg { display: grid; place-items: center; height: 100%; color: var(--c-muted); }
    .thumbs { display: flex; gap: 10px; margin-top: 12px; }
    .thumbs button { width: 72px; height: 72px; padding: 4px; background: #fff !important; border: 2px solid var(--c-border); border-radius: 10px; overflow: hidden; cursor: pointer; background: none; }
    .thumbs button.active { border-color: var(--c-primary); }
    .thumbs img { width: 100%; height: 100%; object-fit: contain; }
    .upper { text-transform: uppercase; letter-spacing: 0.06em; }
    .info h1 { margin: 4px 0 8px; }
    .price-big { font-size: 1.8rem; font-weight: 700; margin: 16px 0 10px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .desc { color: #374151; margin: 18px 0; white-space: pre-line; }
    .buy { flex-wrap: nowrap; }
    .perks { margin-top: 24px; padding-left: 18px; }
    .reviews { margin-top: 48px; }
    .reviews-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 24px; align-items: start; }
    .review { margin-bottom: 12px; padding: 16px; }
    .review p { margin: 8px 0 0; }
    @media (max-width: 860px) {
      .detail, .reviews-grid { grid-template-columns: 1fr; }
    }
  `,
})
export class ProductDetailPage {
  readonly slug = input.required<string>();

  private catalog = inject(CatalogService);
  private cart = inject(CartService);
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
