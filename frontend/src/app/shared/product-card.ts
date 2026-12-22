import { Component, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Product } from '../core/models';
import { CartService } from '../core/cart.service';
import { ToastService } from '../core/toast.service';
import { Stars } from './stars';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, CurrencyPipe, Stars],
  template: `
    @let p = product();
    <article class="pcard">
      <a [routerLink]="['/product', p.slug]" class="media">
        @if (p.images[0]) {
          <img [src]="p.images[0]" [alt]="p.name" loading="lazy" />
        } @else {
          <div class="noimg">No image</div>
        }
        @if (p.compareAtPrice && p.compareAtPrice > p.price) {
          <span class="tag sale">-{{ discount(p) }}%</span>
        } @else if (p.countInStock === 0) {
          <span class="tag out">Sold out</span>
        }
      </a>
      <div class="body">
        <div class="meta">{{ p.brand || p.category.name }}</div>
        <a [routerLink]="['/product', p.slug]" class="name">{{ p.name }}</a>
        <app-stars [rating]="p.rating" [count]="p.numReviews" />
        <div class="foot">
          <span class="price">
            {{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}
            @if (p.compareAtPrice && p.compareAtPrice > p.price) {
              <span class="price-old">{{ p.compareAtPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
            }
          </span>
          <button class="btn btn-sm" (click)="add()" [disabled]="p.countInStock === 0 || busy()" aria-label="Add to cart">
            {{ p.countInStock === 0 ? 'Sold out' : 'Add' }}
          </button>
        </div>
      </div>
    </article>
  `,
  styles: `
    .pcard {
      background: #fff;
      border: 1px solid var(--c-border);
      border-radius: var(--radius);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      height: 100%;
      transition: box-shadow 0.2s, transform 0.2s;
      &:hover { box-shadow: var(--shadow); transform: translateY(-2px); }
    }
    .media { position: relative; aspect-ratio: 1; background: #fff; display: block; padding: 14px; border-bottom: 1px solid var(--c-border); }
    .media img { width: 100%; height: 100%; object-fit: contain; }
    .noimg { display: grid; place-items: center; height: 100%; color: var(--c-muted); }
    .tag { position: absolute; top: 10px; left: 10px; padding: 3px 9px; border-radius: 999px; font-size: 0.75rem; font-weight: 700; color: #fff; }
    .sale { background: var(--c-danger); }
    .out { background: #374151; }
    .body { padding: 14px; display: flex; flex-direction: column; gap: 4px; flex: 1; }
    .meta { font-size: 0.75rem; color: var(--c-muted); text-transform: uppercase; letter-spacing: 0.05em; }
    .name { color: var(--c-text); font-weight: 600; line-height: 1.3; }
    .foot { margin-top: auto; padding-top: 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  `,
})
export class ProductCard {
  readonly product = input.required<Product>();
  private cart = inject(CartService);
  private toast = inject(ToastService);
  protected busy = signal(false);

  protected discount(p: Product) {
    return Math.round((1 - p.price / (p.compareAtPrice || p.price)) * 100);
  }

  protected async add() {
    this.busy.set(true);
    try {
      await this.cart.add(this.product());
      this.toast.success(`${this.product().name} added to cart`);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
