import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '../core/auth.service';
import { CartService } from '../core/cart.service';
import { CatalogService } from '../core/catalog.service';
import { MotionService } from '../motion/motion.service';
import { WishlistService } from '../core/wishlist.service';
import { NotificationsService } from '../core/notifications.service';
import { DatePipe } from '@angular/common';
import { ThemeToggle } from '../shared/theme-toggle';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, FormsModule, DatePipe, ThemeToggle],
  template: `
    <header class="header" [class.scrolled]="motion.progress() > 0.002">
      <div class="container bar">
        <a routerLink="/shop" class="logo" aria-label="ShopCloud shop" data-magnetic="0.2">
          <span class="mark">S</span><span>Shop<b>Cloud</b></span>
        </a>

        <form class="search" (ngSubmit)="search()" role="search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" name="q" [(ngModel)]="query" placeholder="Search iPhone, MacBook, AirPods…" aria-label="Search products" />
          <button class="btn btn-sm" type="submit">Search</button>
        </form>

        <button class="menu-toggle btn btn-ghost" (click)="open.set(!open())" aria-label="Toggle menu">
          <span class="burger" [class.x]="open()"><i></i><i></i></span>
        </button>

        <nav class="nav" [class.open]="open()">
          <a routerLink="/shop" routerLinkActive="active">Shop</a>
          <a routerLink="/account/orders" routerLinkActive="active">My orders</a>
          @if (auth.isAdmin()) {
            <a routerLink="/admin" class="console-link">← Admin console</a>
          }
          <div class="bell-wrap">
            <button class="icon-btn" (click)="toggleBell()" aria-label="Order updates" [attr.aria-expanded]="bell()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
              @if (notes.unread() > 0) { <span class="count">{{ notes.unread() }}</span> }
            </button>
            @if (bell()) {
              <div class="dropdown updates">
                <div class="who"><strong>Order updates</strong><span>Last 30 days</span></div>
                @for (u of notes.updates(); track u.id) {
                  <a [routerLink]="['/orders', u.orderId]" class="update" [class.new]="notes.isNew(u)">
                    <span class="u-ico">{{ u.icon }}</span>
                    <span class="u-body"><strong>{{ u.title }}</strong><small>{{ u.detail }}</small><time>{{ u.at | date: 'd MMM, h:mm a' }}</time></span>
                  </a>
                } @empty {
                  <div class="none">No updates yet. Place an order and its progress shows up here.</div>
                }
                <a routerLink="/account/orders" class="all">View all orders →</a>
              </div>
            }
          </div>
          <app-theme-toggle />
          <a routerLink="/account/wishlist" routerLinkActive="active" class="icon-btn" aria-label="Wishlist">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
            @if (wishlist.count() > 0) { <span class="count">{{ wishlist.count() }}</span> }
          </a>
          <a routerLink="/cart" routerLinkActive="active" class="cart-link" id="cart-target" data-magnetic="0.3" aria-label="Cart">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
            <span class="label">Cart</span>
            @if (cart.count() > 0) {
              <span class="count">{{ cart.count() }}</span>
            }
          </a>
          @if (auth.user(); as user) {
            <div class="account">
              <button class="avatar-btn" (click)="menu.set(!menu()); bell.set(false)" [attr.aria-expanded]="menu()">
                <span class="avatar">{{ initials(user.name) }}</span>
                <span class="hi">Hi, {{ user.name.split(' ')[0] }}</span>
                <span class="chev">▾</span>
              </button>
              @if (menu()) {
                <div class="dropdown" (click)="menu.set(false)">
                  <div class="who"><strong>{{ user.name }}</strong><span>{{ user.email }}</span></div>
                  <a routerLink="/account">My account</a>
                  <a routerLink="/account/orders">Orders &amp; tracking</a>
                  <a routerLink="/account/wishlist">Wishlist</a>
                  <a routerLink="/account/profile">Profile &amp; address</a>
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
          <span class="note"><i></i>Free shipping on orders over ₹999</span>
        </div>
      </div>
      <div class="progress" [style.transform]="'scaleX(' + motion.progress() + ')'"></div>
    </header>
  `,
  styles: `
    .header {
      position: sticky; top: 0; z-index: 50;
      background: rgb(var(--paper) / 0.55);
      backdrop-filter: blur(18px) saturate(160%);
      -webkit-backdrop-filter: blur(18px) saturate(160%);
      border-bottom: 1px solid transparent;
      transition: background 0.4s, border-color 0.4s;
    }
    .header.scrolled { background: rgb(var(--paper) / 0.78); border-bottom-color: var(--c-border); }
    .bar { display: flex; align-items: center; gap: 22px; height: 70px; }
    .logo { display: flex; align-items: center; gap: 10px; font-family: var(--font-display); font-size: 1.3rem; font-weight: 600; color: var(--c-text) !important; }
    .logo b { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .mark { width: 34px; height: 34px; border-radius: 10px; background: var(--grad); color: #fff; display: grid; place-items: center; font-weight: 800; box-shadow: 0 6px 20px -6px rgb(139 123 255 / 0.8); }
    .search {
      flex: 1; display: flex; align-items: center; gap: 8px; max-width: 520px; padding: 5px 5px 5px 14px;
      border-radius: 999px; background: rgb(var(--ink) / 0.05); border: 1px solid var(--c-border);
      transition: border-color 0.3s, background 0.3s, box-shadow 0.3s;
    }
    .search:focus-within { border-color: rgb(139 123 255 / 0.6); background: rgb(139 123 255 / 0.08); box-shadow: 0 0 0 4px rgb(139 123 255 / 0.15); }
    .search svg { width: 18px; height: 18px; fill: none; stroke: var(--c-muted); stroke-width: 2; flex-shrink: 0; }
    .search input { flex: 1; min-width: 0; background: none; border: 0; outline: none; color: var(--c-text); font: inherit; }
    .search input::placeholder { color: var(--c-faint); }
    .nav { display: flex; align-items: center; gap: 22px; margin-left: auto; }
    .nav > a { position: relative; color: var(--c-text-2); font-weight: 500; padding: 6px 0; }
    .nav > a:not(.cart-link)::after {
      content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; border-radius: 2px; background: var(--grad);
      transform: scaleX(0); transform-origin: right; transition: transform 0.45s var(--ease);
    }
    .nav > a:hover::after, .nav > a.active::after { transform: scaleX(1); transform-origin: left; }
    .nav > a.active, .nav > a:hover { color: var(--c-strong); }
    .cart-link { display: inline-flex; align-items: center; gap: 7px; }
    .cart-link svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: round; }
    .count {
      background: var(--grad); color: #fff; border-radius: 999px; font-size: 0.7rem; min-width: 20px; height: 20px; padding: 0 6px;
      display: grid; place-items: center; font-weight: 700; box-shadow: 0 0 14px rgb(139 123 255 / 0.7);
    }
    .cart-link.bump { animation: bump 0.6s var(--ease); }
    .cart-link.bump .count { animation: pop 0.6s var(--ease); }
    @keyframes bump { 30% { transform: scale(1.25) rotate(-8deg); } 60% { transform: scale(0.95) rotate(4deg); } }
    @keyframes pop { 40% { transform: scale(1.6); } }
    .account, .bell-wrap { position: relative; }
    .icon-btn { position: relative; display: inline-grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; background: none; border: 1px solid transparent; color: var(--c-text-2); cursor: pointer; transition: background 0.2s, color 0.2s; }
    .icon-btn:hover, .icon-btn.active { background: var(--c-surface-2); color: var(--c-strong); }
    .icon-btn svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: round; stroke-linecap: round; }
    .icon-btn .count { position: absolute; top: -2px; right: -4px; }
    .console-link { color: var(--t-violet) !important; }
    .updates { width: 360px; max-height: 70vh; overflow-y: auto; }
    .dropdown a.update { display: flex; gap: 12px; align-items: flex-start; }
    .u-ico { font-size: 1.1rem; line-height: 1.4; }
    .dropdown a.update.new { background: rgb(139 123 255 / 0.08); }
    .dropdown a.update.new .u-body strong::after { content: ''; display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--c-primary); margin-left: 8px; vertical-align: middle; }
    .u-body { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
    .u-body strong { font-size: 0.88rem; }
    .u-body small { color: var(--c-text-2); font-size: 0.8rem; }
    .u-body time { color: var(--c-muted); font-size: 0.72rem; }
    .none { padding: 14px 12px; color: var(--c-muted); font-size: 0.86rem; }
    .dropdown a.all { border-top: 1px solid var(--c-border); margin-top: 6px; border-radius: 0 0 10px 10px; color: var(--t-violet); font-size: 0.86rem; }
    .avatar-btn { display: flex; align-items: center; gap: 9px; background: none; border: 0; color: var(--c-text); font: inherit; padding: 4px; cursor: pointer; }
    .avatar { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-size: 0.78rem; font-weight: 700; background: linear-gradient(135deg, #3b2f86, #145f73); border: 1px solid rgb(var(--ink) / 0.18); }
    .hi { font-weight: 500; }
    .chev { color: var(--c-muted); font-size: 0.75rem; }
    .dropdown {
      position: absolute; right: 0; top: calc(100% + 10px); background: rgb(var(--paper) / 0.92); backdrop-filter: blur(20px);
      border: 1px solid var(--c-border-strong); border-radius: 16px; box-shadow: var(--shadow); min-width: 220px; padding: 8px;
      display: flex; flex-direction: column; animation: drop 0.35s var(--ease); transform-origin: top right;
    }
    @keyframes drop { from { opacity: 0; transform: translateY(-8px) scale(0.96); } }
    .who { padding: 8px 12px 12px; border-bottom: 1px solid var(--c-border); margin-bottom: 6px; display: flex; flex-direction: column; }
    .who span { font-size: 0.78rem; color: var(--c-muted); }
    .dropdown a, .dropdown button { padding: 10px 12px; border-radius: 10px; color: var(--c-text); text-align: left; background: none; border: 0; font: inherit; cursor: pointer; transition: background 0.2s, padding 0.3s var(--ease); }
    .dropdown a:hover, .dropdown button:hover { background: rgb(139 123 255 / 0.14); padding-left: 16px; }
    .subnav { border-top: 1px solid var(--c-border); }
    .subnav-inner { display: flex; align-items: center; gap: 26px; height: 42px; overflow-x: auto; white-space: nowrap; scrollbar-width: none; }
    .subnav a { color: var(--c-muted); font-size: 0.86rem; font-weight: 500; transition: color 0.2s; }
    .subnav a:hover { color: var(--c-strong); }
    .note { margin-left: auto; color: var(--t-violet); font-size: 0.8rem; display: inline-flex; align-items: center; gap: 8px; }
    .note i { width: 6px; height: 6px; border-radius: 50%; background: var(--c-success); box-shadow: 0 0 10px var(--c-success); animation: blink 1.8s infinite; }
    .progress { position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: var(--grad); transform-origin: left; transform: scaleX(0); }
    .menu-toggle { display: none; }
    .burger { width: 20px; height: 12px; position: relative; display: block; }
    .burger i { position: absolute; left: 0; right: 0; height: 2px; background: currentColor; border-radius: 2px; transition: transform 0.4s var(--ease), top 0.4s var(--ease); }
    .burger i:first-child { top: 0; }
    .burger i:last-child { top: 10px; }
    .burger.x i:first-child { top: 5px; transform: rotate(45deg); }
    .burger.x i:last-child { top: 5px; transform: rotate(-45deg); }
    @media (max-width: 860px) {
      .bar { flex-wrap: wrap; height: auto; padding-top: 12px; padding-bottom: 12px; gap: 12px; }
      .search { order: 3; max-width: none; flex-basis: 100%; }
      .menu-toggle { display: inline-flex; margin-left: auto; }
      .nav { display: none; flex-basis: 100%; flex-direction: column; align-items: flex-start; gap: 12px; order: 4; }
      .nav.open { display: flex; animation: drop 0.4s var(--ease); }
      .dropdown { position: static; box-shadow: none; }
      .updates { width: 100%; }
      .note { display: none; }
    }
  `,
})
export class Header {
  protected auth = inject(AuthService);
  protected cart = inject(CartService);
  protected motion = inject(MotionService);
  protected wishlist = inject(WishlistService);
  protected notes = inject(NotificationsService);
  protected bell = signal(false);
  protected categories = toSignal(inject(CatalogService).categories());
  private router = inject(Router);

  protected query = signal('');
  protected open = signal(false);
  protected menu = signal(false);

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => {
      this.open.set(false);
      this.menu.set(false);
      this.bell.set(false);
    });
  }

  protected toggleBell() {
    const next = !this.bell();
    this.bell.set(next);
    this.menu.set(false);
    if (next) this.notes.markSeen();
  }

  protected initials(name: string) {
    return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  }

  protected search() {
    const q = this.query().trim();
    this.router.navigate(['/shop'], { queryParams: q ? { q } : {} });
  }
}
