import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { CatalogService } from '../core/catalog.service';
import { AuthService } from '../core/auth.service';
import { CartService } from '../core/cart.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, FormsModule],
  template: `
    <header class="header">
      <div class="container bar">
        <a routerLink="/" class="logo" aria-label="ShopCloud home">
          <span class="mark">S</span><span>Shop<b>Cloud</b></span>
        </a>

        <form class="search" (ngSubmit)="search()" role="search">
          <input class="input" type="search" name="q" [(ngModel)]="query" placeholder="Search iPhone, MacBook, AirPods…" aria-label="Search products" />
          <button class="btn btn-sm" type="submit">Search</button>
        </form>

        <button class="menu-toggle btn btn-ghost" (click)="open.set(!open())" aria-label="Toggle menu">☰</button>

        <nav class="nav" [class.open]="open()">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Home</a>
          <a routerLink="/shop" routerLinkActive="active">Shop</a>
          @if (auth.isAdmin()) {
            <a routerLink="/admin" routerLinkActive="active">Admin</a>
          }
          <a routerLink="/cart" routerLinkActive="active" class="cart-link">
            Cart
            @if (cart.count() > 0) {
              <span class="count">{{ cart.count() }}</span>
            }
          </a>
          @if (auth.user(); as user) {
            <div class="account">
              <button class="btn btn-ghost btn-sm" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()">
                Hi, {{ user.name.split(' ')[0] }} ▾
              </button>
              @if (menu()) {
                <div class="dropdown" (click)="menu.set(false)">
                  <div class="who"><strong>{{ user.name }}</strong><span>{{ user.email }}</span></div>
                  <a routerLink="/account/orders">My orders</a>
                  <a routerLink="/account/profile">Profile</a>
                  <button (click)="auth.logout()">Log out</button>
                </div>
              }
            </div>
          }
        </nav>
      </div>
      <div class="subnav">
        <div class="container subnav-inner">
          @for (c of categories() ?? []; track c._id) {
            <a [routerLink]="['/shop']" [queryParams]="{ category: c.slug }">{{ c.name }}</a>
          }
          <a [routerLink]="['/shop']" [queryParams]="{ featured: true }">Featured</a>
          <span class="note">🚚 Free shipping on orders over ₹999</span>
        </div>
      </div>
    </header>
  `,
  styles: `
    .header { background: #fff; border-bottom: 1px solid var(--c-border); position: sticky; top: 0; z-index: 50; }
    .bar { display: flex; align-items: center; gap: 20px; height: 66px; }
    .logo { display: flex; align-items: center; gap: 8px; font-size: 1.25rem; color: var(--c-text); text-decoration: none !important; }
    .logo b { color: var(--c-primary); }
    .mark { width: 32px; height: 32px; border-radius: 9px; background: linear-gradient(135deg, #4f46e5, #06b6d4); color: #fff; display: grid; place-items: center; font-weight: 800; }
    .search { flex: 1; display: flex; gap: 8px; max-width: 520px; }
    .search .input { padding: 8px 12px; }
    .nav { display: flex; align-items: center; gap: 18px; margin-left: auto; }
    .nav > a:not(.btn) { color: var(--c-text); font-weight: 500; text-decoration: none; }
    .nav > a.active { color: var(--c-primary); }
    .cart-link { display: inline-flex; align-items: center; gap: 6px; }
    .count { background: var(--c-primary); color: #fff; border-radius: 999px; font-size: 0.72rem; padding: 1px 7px; font-weight: 700; }
    .account { position: relative; }
    .dropdown {
      position: absolute; right: 0; top: calc(100% + 6px); background: #fff; border: 1px solid var(--c-border);
      border-radius: 10px; box-shadow: var(--shadow); min-width: 170px; padding: 6px; display: flex; flex-direction: column;
    }
    .dropdown a, .dropdown button {
      padding: 9px 12px; border-radius: 6px; color: var(--c-text); text-align: left; background: none; border: 0; font: inherit; cursor: pointer;
    }
    .dropdown a:hover, .dropdown button:hover { background: #f3f4f6; text-decoration: none; }
    .menu-toggle { display: none; }
    .who { padding: 8px 12px 10px; border-bottom: 1px solid var(--c-border); margin-bottom: 4px; display: flex; flex-direction: column; }
    .who span { font-size: 0.78rem; color: var(--c-muted); }
    .subnav { background: #1e1b4b; }
    .subnav-inner { display: flex; align-items: center; gap: 22px; height: 40px; overflow-x: auto; white-space: nowrap; }
    .subnav a { color: #c7d2fe; font-size: 0.88rem; font-weight: 500; }
    .subnav a:hover { color: #fff; text-decoration: none; }
    .note { margin-left: auto; color: #a5b4fc; font-size: 0.82rem; }
    @media (max-width: 860px) {
      .bar { flex-wrap: wrap; height: auto; padding-top: 10px; padding-bottom: 10px; }
      .search { order: 3; max-width: none; flex-basis: 100%; }
      .menu-toggle { display: inline-flex; margin-left: auto; }
      .nav { display: none; flex-basis: 100%; flex-direction: column; align-items: flex-start; gap: 10px; order: 4; }
      .nav.open { display: flex; }
      .dropdown { position: static; box-shadow: none; }
      .note { display: none; }
    }
  `,
})
export class Header {
  protected auth = inject(AuthService);
  protected cart = inject(CartService);
  protected categories = toSignal(inject(CatalogService).categories());
  private router = inject(Router);

  protected query = signal('');
  protected open = signal(false);
  protected menu = signal(false);

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      this.open.set(false);
      this.menu.set(false);
    });
  }

  protected search() {
    const q = this.query().trim();
    this.router.navigate(['/shop'], { queryParams: q ? { q } : {} });
  }
}
