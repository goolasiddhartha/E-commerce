import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Product } from '../core/models';
import { CartService } from '../core/cart.service';
import { ToastService } from '../core/toast.service';
import { flyToCart } from '../motion/fly-to-cart';
import { WishlistService } from '../core/wishlist.service';
import { Stars } from './stars';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, CurrencyPipe, Stars],
  template: `
    @let p = product();
    <article class="pcard" data-tilt="6">
      <a [routerLink]="['/product', p.slug]" class="media photo" data-cursor="View">
        @if (p.images[0]) {
          <img #photo class="main" [class.has-alt]="!!p.images[1]" [src]="p.images[0]" [alt]="p.name" loading="lazy" />
          @if (p.images[1]) {
            <img class="alt" [src]="p.images[1]" alt="" loading="lazy" />
          }
        } @else {
          <div class="noimg">No image</div>
        }
        @if (p.compareAtPrice && p.compareAtPrice > p.price) {
          <span class="tag sale">−{{ discount(p) }}%</span>
        } @else if (p.countInStock === 0) {
          <span class="tag out">Sold out</span>
        } @else if (p.countInStock <= 5) {
          <span class="tag low">Only {{ p.countInStock }} left</span>
        }
        <span class="glare"></span>
      </a>
      <button class="heart" [class.on]="wishlist.has(p._id)" (click)="wishlist.toggle(p)"
        [attr.aria-label]="(wishlist.has(p._id) ? 'Remove ' : 'Save ') + p.name + (wishlist.has(p._id) ? ' from' : ' to') + ' wishlist'"
        [attr.aria-pressed]="wishlist.has(p._id)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
      </button>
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
          <button class="add" (click)="add()" [disabled]="p.countInStock === 0 || busy()" [attr.aria-label]="'Add ' + p.name + ' to cart'">
            @if (p.countInStock === 0) { Sold out } @else if (added()) { ✓ Added } @else { <span class="plus">+</span> Add }
          </button>
        </div>
      </div>
    </article>
  `,
  styles: `
    :host { display: block; }
    .pcard {
      position: relative;
      background: linear-gradient(180deg, rgb(var(--ink) / 0.05), rgb(var(--ink) / 0.02));
      border: 1px solid var(--c-border);
      border-radius: 22px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      height: 100%;
      transition: border-color 0.4s, box-shadow 0.5s var(--ease);
      will-change: transform;
    }
    .pcard:hover { border-color: rgb(139 123 255 / 0.45); box-shadow: 0 30px 60px -25px rgb(139 123 255 / 0.45); }
    .media { position: relative; aspect-ratio: 1; display: block; margin: 8px 8px 0; border-radius: 16px; overflow: hidden; }
    .media img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; padding: 18px; transition: transform 0.9s var(--ease), opacity 0.6s var(--ease); }
    .media .alt { opacity: 0; transform: scale(1.06); }
    .pcard:hover .media .main { transform: scale(1.07); }
    .pcard:hover .media .main.has-alt { opacity: 0; }
    .pcard:hover .media .alt { opacity: 1; transform: scale(1); }
    .glare {
      position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 0.4s;
      background: radial-gradient(circle at var(--mx, 50%) var(--my, 50%), rgb(var(--ink) / 0.55), transparent 45%);
      mix-blend-mode: soft-light;
    }
    .pcard:hover .glare { opacity: 1; }
    .noimg { display: grid; place-items: center; height: 100%; color: #64748b; }
    .heart { position: absolute; top: 18px; right: 18px; z-index: 2; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
      background: rgb(var(--paper) / 0.55); backdrop-filter: blur(8px); border: 1px solid rgb(var(--ink) / 0.14); color: var(--c-strong); transition: transform 0.25s var(--ease), background 0.25s; }
    .heart:hover { transform: scale(1.12); }
    .heart svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; transition: fill 0.25s; }
    .heart.on { color: #ff5c8a; background: rgb(255 92 138 / 0.16); border-color: rgb(255 92 138 / 0.4); }
    .heart.on svg { fill: currentColor; animation: heartpop 0.45s var(--ease); }
    @keyframes heartpop { 40% { transform: scale(1.35); } }
    .tag { position: absolute; top: 12px; left: 12px; padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; color: #fff; z-index: 1; letter-spacing: 0.02em; }
    .sale { background: linear-gradient(120deg, #f43f5e, #f97316); box-shadow: 0 6px 16px -4px rgb(244 63 94 / 0.6); }
    .out { background: #3a3a4d; }
    .low { background: rgb(251 191 36 / 0.95); color: #1c1400; }
    .body { padding: 16px 18px 18px; display: flex; flex-direction: column; gap: 5px; flex: 1; }
    .meta { font-size: 0.7rem; color: var(--c-muted); text-transform: uppercase; letter-spacing: 0.12em; }
    .name { color: var(--c-text); font-weight: 600; line-height: 1.35; transition: color 0.2s; }
    .name:hover { color: var(--t-violet); }
    .foot { margin-top: auto; padding-top: 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .price { font-size: 1.08rem; }
    .add {
      display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--c-border-strong); background: rgb(var(--ink) / 0.06);
      color: var(--c-text); font: inherit; font-size: 0.84rem; font-weight: 600; padding: 7px 14px; border-radius: 999px; cursor: pointer;
      transition: background 0.35s var(--ease), border-color 0.35s, transform 0.3s var(--ease), box-shadow 0.35s;
    }
    .add .plus { font-size: 1.05rem; line-height: 1; transition: transform 0.4s var(--ease); }
    .add:hover:not(:disabled) { background: var(--grad); border-color: transparent; box-shadow: 0 10px 24px -8px rgb(139 123 255 / 0.8); }
    .add:hover:not(:disabled) .plus { transform: rotate(90deg); }
    .add:active:not(:disabled) { transform: scale(0.94); }
    .add:disabled { opacity: 0.5; cursor: not-allowed; }
  `,
})
export class ProductCard {
  protected wishlist = inject(WishlistService);
  readonly product = input.required<Product>();
  private photo = viewChild<ElementRef<HTMLImageElement>>('photo');
  private cart = inject(CartService);
  private toast = inject(ToastService);
  protected busy = signal(false);
  protected added = signal(false);

  protected discount(p: Product) {
    return Math.round((1 - p.price / (p.compareAtPrice || p.price)) * 100);
  }

  protected async add() {
    this.busy.set(true);
    try {
      flyToCart(this.photo()?.nativeElement);
      await this.cart.add(this.product());
      this.added.set(true);
      setTimeout(() => this.added.set(false), 1600);
      this.toast.success(`${this.product().name} added to cart`);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
