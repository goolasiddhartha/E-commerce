import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Footer for signed-in shoppers: no marketing, just help and shortcuts they actually use
 * (track an order, delivery and cancellation rules, support contact, account pages).
 */
@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  template: `
    <footer class="footer">
      <div class="container">
        <div class="help">
          <a routerLink="/account/orders" class="tile">
            <span class="ico">📦</span>
            <span><strong>Track an order</strong><small>Live status and who is delivering it</small></span>
          </a>
          <div class="tile">
            <span class="ico">🚚</span>
            <span><strong>Delivery in 2–4 days</strong><small>Free over ₹999, otherwise ₹49</small></span>
          </div>
          <div class="tile">
            <span class="ico">↩️</span>
            <span><strong>Cancel before it ships</strong><small>From the order page, full refund</small></span>
          </div>
          <a href="mailto:support@shopcloud.test" class="tile">
            <span class="ico">💬</span>
            <span><strong>Need help?</strong><small>support&#64;shopcloud.test · 9am–9pm</small></span>
          </a>
        </div>

        <div class="cols">
          <div>
            <h4>Shop</h4>
            <a routerLink="/shop" [queryParams]="{ category: 'smartphones' }">Smartphones</a>
            <a routerLink="/shop" [queryParams]="{ category: 'laptops' }">Laptops</a>
            <a routerLink="/shop" [queryParams]="{ category: 'tablets' }">Tablets</a>
            <a routerLink="/shop" [queryParams]="{ category: 'audio' }">Audio</a>
            <a routerLink="/shop" [queryParams]="{ category: 'accessories' }">Accessories</a>
          </div>
          <div>
            <h4>Your account</h4>
            <a routerLink="/account">Account overview</a>
            <a routerLink="/account/orders">Orders</a>
            <a routerLink="/account/wishlist">Wishlist</a>
            <a routerLink="/cart">Cart</a>
            <a routerLink="/account/profile">Profile &amp; address</a>
          </div>
          <div>
            <h4>Payments</h4>
            <span>Card or cash on delivery</span>
            <span>Prices include 18% GST</span>
            <span>GST invoice with every order</span>
          </div>
        </div>

        <div class="copy">
          <span>© {{ year }} ShopCloud</span>
          <span>Payments are simulated in this demo</span>
        </div>
      </div>
    </footer>
  `,
  styles: `
    .footer { margin-top: 72px; padding: 36px 0 24px; border-top: 1px solid var(--c-border); background: rgb(var(--ink) / 0.015); }
    .help { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .tile { display: flex; gap: 12px; align-items: center; padding: 14px 16px; border-radius: 16px; border: 1px solid var(--c-border);
      background: var(--c-surface); color: var(--c-text); transition: border-color 0.25s, transform 0.25s; }
    a.tile:hover { border-color: rgb(139 123 255 / 0.5); transform: translateY(-2px); }
    .ico { font-size: 1.35rem; }
    .tile strong { display: block; font-size: 0.92rem; }
    .tile small { color: var(--c-muted); font-size: 0.8rem; }
    .cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; padding: 32px 0 24px; }
    h4 { font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.12em; color: var(--c-muted); margin: 0 0 12px; }
    .cols a, .cols span { display: block; width: fit-content; color: var(--c-text-2); margin-bottom: 7px; font-size: 0.9rem; }
    .cols a:hover { color: var(--c-strong); }
    .cols span { color: var(--c-muted); }
    .copy { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-top: 16px; border-top: 1px solid var(--c-border); color: var(--c-faint); font-size: 0.8rem; }
    @media (max-width: 900px) { .help { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 560px) { .help, .cols { grid-template-columns: 1fr; } .cols { grid-template-columns: 1fr 1fr; } }
  `,
})
export class Footer {
  protected year = new Date().getFullYear();
}
