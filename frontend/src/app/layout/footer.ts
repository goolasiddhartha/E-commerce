import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  template: `
    <footer class="footer">
      <div class="container cols">
        <div>
          <div class="brand">Shop<b>Cloud</b></div>
          <p class="muted small">Your online store for smartphones, laptops, tablets, audio and accessories. Genuine products, fast delivery.</p>
        </div>
        <div>
          <h4>Shop</h4>
          <a routerLink="/shop">All products</a>
          <a routerLink="/shop" [queryParams]="{ sort: 'newest' }">New arrivals</a>
          <a routerLink="/shop" [queryParams]="{ category: 'smartphones' }">Smartphones</a>
          <a routerLink="/shop" [queryParams]="{ category: 'laptops' }">Laptops</a>
          <a routerLink="/cart">Cart</a>
        </div>
        <div>
          <h4>Account</h4>
          <a routerLink="/account/orders">My orders</a>
          <a routerLink="/account/profile">Profile</a>
        </div>
        <div>
          <h4>Help</h4>
          <span class="muted small">Free shipping on orders over $100</span>
          <span class="muted small">Delivery in 2–4 business days</span>
          <span class="muted small">Cancel any order before it ships</span>
          <span class="muted small">support@shopcloud.test</span>
        </div>
      </div>
      <div class="container copy muted small">© {{ year }} ShopCloud · Cloud-Based E-Commerce Application · Payments are simulated</div>
    </footer>
  `,
  styles: `
    .footer { background: #0f172a; color: #cbd5e1; padding: 40px 0 20px; margin-top: auto; }
    .cols { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 24px; }
    .brand { font-size: 1.2rem; color: #fff; margin-bottom: 8px; }
    .brand b { color: #818cf8; }
    h4 { color: #fff; font-size: 0.95rem; }
    a, span { display: block; color: #cbd5e1; margin-bottom: 6px; }
    .muted { color: #94a3b8; }
    .copy { border-top: 1px solid #1e293b; margin-top: 24px; padding-top: 16px; }
    @media (max-width: 720px) { .cols { grid-template-columns: 1fr 1fr; } }
  `,
})
export class Footer {
  protected year = new Date().getFullYear();
}
