import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AdminService } from '../core/order.service';
import { ThemeToggle } from '../shared/theme-toggle';

/**
 * The admin console: a separate back-office app with its own shell.
 * No store header, footer or cart here; "View storefront" opens the shop.
 */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, DatePipe, ThemeToggle],
  template: `
    <div class="console" [class.nav-open]="navOpen()">
      <aside class="side">
        <a routerLink="/admin" class="brand">
          <span class="mark">S</span>
          <span>Shop<b>Cloud</b></span>
          <span class="pill">Admin</span>
        </a>

        <nav (click)="navOpen.set(false)">
          <span class="group">Overview</span>
          <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }"><i>📊</i>Dashboard</a>

          <span class="group">Sales</span>
          <a routerLink="/admin/orders" routerLinkActive="active">
            <i>📦</i>Orders
            @if (toShip()) { <em class="count" title="Paid orders waiting to be shipped">{{ toShip() }}</em> }
          </a>
          <a routerLink="/admin/fleet" routerLinkActive="active">
            <i>🛵</i>Delivery fleet
            @if (outForDelivery()) { <em class="count soft">{{ outForDelivery() }}</em> }
          </a>

          <span class="group">Catalog</span>
          <a routerLink="/admin/products" routerLinkActive="active">
            <i>📱</i>Products
            @if (lowStock()) { <em class="count warn" title="Low or out of stock">{{ lowStock() }}</em> }
          </a>
          <a routerLink="/admin/categories" routerLinkActive="active"><i>🗂️</i>Categories</a>

          <span class="group">People</span>
          <a routerLink="/admin/users" routerLinkActive="active"><i>👥</i>Customers &amp; staff</a>
        </nav>

        <div class="side-foot">
          <a routerLink="/shop" class="store-link">
            <span>🛍️</span>
            <div><strong>View storefront</strong><small>See the shop as customers do</small></div>
            <span class="arrow">↗</span>
          </a>
        </div>
      </aside>

      <div class="scrim" (click)="navOpen.set(false)"></div>

      <div class="body">
        <header class="top">
          <button class="burger" (click)="navOpen.set(!navOpen())" aria-label="Open menu"><span></span><span></span><span></span></button>
          <div class="crumb">
            <span class="muted">Admin</span>
            <span class="sep">/</span>
            <strong>{{ pageTitle() }}</strong>
          </div>

          <form class="search" (ngSubmit)="search()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input name="q" [(ngModel)]="q" placeholder="Search products by name or brand…" aria-label="Search products" />
          </form>

          <div class="top-actions">
            <app-theme-toggle />
            <div class="menu-wrap">
              <button class="icon-btn" (click)="toggle('alerts')" aria-label="Alerts">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
                @if (alertCount()) { <span class="dot">{{ alertCount() }}</span> }
              </button>
              @if (open() === 'alerts') {
                <div class="dropdown alerts" (click)="open.set(null)">
                  <div class="dd-head">Needs your attention</div>
                  @if (toShip()) {
                    <a routerLink="/admin/orders" [queryParams]="{ status: 'processing' }"><span>📦</span><div><strong>{{ toShip() }} paid orders to ship</strong><small>Customers are waiting for dispatch</small></div></a>
                  }
                  @if (awaitingPayment()) {
                    <a routerLink="/admin/orders" [queryParams]="{ status: 'pending' }"><span>⏳</span><div><strong>{{ awaitingPayment() }} awaiting payment</strong><small>Card orders not paid yet</small></div></a>
                  }
                  @for (p of stats.value()?.lowStock ?? []; track p._id) {
                    <a [routerLink]="['/admin/products', p._id]"><span>{{ p.countInStock === 0 ? '🚫' : '⚠️' }}</span><div><strong>{{ p.name }}</strong><small>{{ p.countInStock === 0 ? 'Out of stock' : 'Only ' + p.countInStock + ' left' }}</small></div></a>
                  }
                  @if (!alertCount()) { <p class="muted small empty">All caught up. 🎉</p> }
                </div>
              }
            </div>

            <div class="menu-wrap">
              <button class="me" (click)="toggle('me')">
                <span class="avatar">{{ initials() }}</span>
                <span class="who"><strong>{{ auth.user()?.name }}</strong><small>Store admin</small></span>
              </button>
              @if (open() === 'me') {
                <div class="dropdown" (click)="open.set(null)">
                  <div class="dd-head">{{ auth.user()?.email }}</div>
                  <a routerLink="/shop">🛍️ View storefront</a>
                  <a routerLink="/account/profile">⚙️ My profile</a>
                  <button (click)="auth.logout()">↩ Log out</button>
                </div>
              }
            </div>
          </div>
        </header>

        <main class="content">
          <div class="today muted small">{{ now | date: 'EEEE, d MMMM y' }}</div>
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .console { display: grid; grid-template-columns: 256px minmax(0, 1fr); min-height: 100vh; }

    .side {
      position: sticky; top: 0; height: 100vh; display: flex; flex-direction: column; gap: 8px; padding: 22px 16px;
      background: linear-gradient(180deg, rgb(var(--ink) / 0.045), rgb(var(--ink) / 0.015)); border-right: 1px solid var(--c-border);
      backdrop-filter: blur(16px); z-index: 30;
    }
    .brand { display: flex; align-items: center; gap: 10px; padding: 0 8px 18px; font-family: var(--font-display); font-size: 1.2rem; font-weight: 600; color: var(--c-text); }
    .brand b { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .mark { width: 34px; height: 34px; border-radius: 11px; background: var(--grad); display: grid; place-items: center; font-weight: 800; box-shadow: var(--glow); color: #fff; }
    .pill { font-family: var(--font); font-size: 0.66rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; padding: 3px 8px; border-radius: 999px; background: var(--c-primary-50); color: var(--t-violet); border: 1px solid rgb(139 123 255 / 0.35); }
    nav { display: flex; flex-direction: column; gap: 2px; overflow-y: auto; }
    .group { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.14em; color: var(--c-faint); font-weight: 700; padding: 16px 12px 6px; }
    nav a { position: relative; display: flex; gap: 11px; align-items: center; padding: 10px 12px; border-radius: 12px; color: var(--c-text-2); font-weight: 500; transition: background 0.3s, color 0.3s, padding 0.4s var(--ease); }
    nav a i { font-style: normal; width: 20px; text-align: center; }
    nav a:hover { background: var(--c-surface-2); color: var(--c-strong); padding-left: 16px; }
    nav a.active { background: var(--c-primary-50); color: var(--c-strong); }
    nav a.active::before { content: ''; position: absolute; left: 0; top: 22%; bottom: 22%; width: 3px; border-radius: 3px; background: var(--grad); }
    .count { margin-left: auto; font-style: normal; font-size: 0.72rem; font-weight: 700; min-width: 22px; height: 22px; padding: 0 7px; border-radius: 999px; display: grid; place-items: center; background: var(--grad); color: #fff; }
    .count.soft { background: rgb(34 211 238 / 0.16); color: var(--t-cyan); }
    .count.warn { background: rgb(251 191 36 / 0.16); color: var(--t-amber); }
    .side-foot { margin-top: auto; }
    .store-link { display: flex; align-items: center; gap: 12px; padding: 14px; border-radius: 16px; background: var(--c-surface); border: 1px solid var(--c-border); color: var(--c-text); transition: border-color 0.3s, transform 0.4s var(--ease); }
    .store-link:hover { border-color: rgb(139 123 255 / 0.5); transform: translateY(-2px); }
    .store-link strong { display: block; font-size: 0.88rem; }
    .store-link small { color: var(--c-muted); font-size: 0.76rem; }
    .store-link .arrow { margin-left: auto; color: var(--c-muted); }

    .body { min-width: 0; display: flex; flex-direction: column; }
    .top {
      position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 18px; padding: 14px 32px;
      background: rgb(var(--paper) / 0.72); backdrop-filter: blur(18px) saturate(1.4); border-bottom: 1px solid var(--c-border);
    }
    .crumb { display: flex; gap: 8px; align-items: center; white-space: nowrap; }
    .crumb .sep { color: #4b4b60; }
    .search { flex: 1; max-width: 440px; margin-left: auto; position: relative; }
    .search svg { position: absolute; left: 14px; top: 50%; translate: 0 -50%; width: 16px; height: 16px; fill: none; stroke: var(--c-muted); stroke-width: 2; stroke-linecap: round; }
    .search input { width: 100%; padding: 10px 14px 10px 40px; border-radius: 999px; border: 1px solid var(--c-border); background: var(--c-surface); color: var(--c-text); font: inherit; font-size: 0.9rem; outline: none; transition: border-color 0.3s, box-shadow 0.3s; }
    .search input:focus { border-color: var(--c-primary); box-shadow: 0 0 0 4px rgb(139 123 255 / 0.15); }
    .top-actions { display: flex; gap: 10px; align-items: center; }
    .menu-wrap { position: relative; }
    .icon-btn { position: relative; width: 42px; height: 42px; border-radius: 50%; border: 1px solid var(--c-border); background: var(--c-surface); display: grid; place-items: center; cursor: pointer; transition: border-color 0.3s; }
    .icon-btn:hover { border-color: var(--c-border-strong); }
    .icon-btn svg { width: 18px; height: 18px; fill: none; stroke: #e2e2ee; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    .icon-btn .dot { position: absolute; top: -3px; right: -3px; min-width: 19px; height: 19px; padding: 0 5px; border-radius: 999px; background: #f43f5e; color: #fff; font-size: 0.68rem; font-weight: 700; display: grid; place-items: center; box-shadow: 0 0 0 3px var(--c-bg); animation: pop 0.5s var(--ease); }
    @keyframes pop { from { transform: scale(0); } }
    .me { display: flex; align-items: center; gap: 10px; padding: 4px 12px 4px 4px; border-radius: 999px; border: 1px solid var(--c-border); background: var(--c-surface); color: var(--c-text); cursor: pointer; font: inherit; }
    .avatar { width: 34px; height: 34px; border-radius: 50%; background: var(--grad); display: grid; place-items: center; font-weight: 700; font-size: 0.8rem; color: #fff; }
    .who { display: flex; flex-direction: column; text-align: left; line-height: 1.15; }
    .who strong { font-size: 0.86rem; }
    .who small { font-size: 0.72rem; color: var(--c-muted); }
    .dropdown {
      position: absolute; right: 0; top: calc(100% + 10px); width: 300px; padding: 8px; border-radius: 18px; z-index: 50;
      background: rgb(var(--paper) / 0.96); border: 1px solid var(--c-border-strong); backdrop-filter: blur(20px); box-shadow: 0 30px 60px -20px rgb(0 0 0 / 0.8);
      display: flex; flex-direction: column; animation: dd 0.35s var(--ease);
    }
    @keyframes dd { from { opacity: 0; transform: translateY(-8px) scale(0.98); } }
    .dd-head { padding: 8px 10px 10px; font-size: 0.78rem; color: var(--c-muted); border-bottom: 1px solid var(--c-border); margin-bottom: 6px; }
    .dropdown a, .dropdown button { display: flex; gap: 10px; align-items: center; padding: 10px; border-radius: 12px; color: var(--c-text); background: none; border: 0; font: inherit; text-align: left; cursor: pointer; }
    .dropdown a:hover, .dropdown button:hover { background: var(--c-surface-2); }
    .alerts a strong { display: block; font-size: 0.86rem; }
    .alerts a small { color: var(--c-muted); font-size: 0.76rem; }
    .empty { padding: 10px; }

    .content { padding: 26px 32px 60px; min-width: 0; }
    .today { margin-bottom: 4px; }
    .burger { display: none; }
    .scrim { display: none; }

    @media (max-width: 980px) {
      .console { grid-template-columns: 1fr; }
      .side { position: fixed; left: 0; top: 0; bottom: 0; width: 270px; transform: translateX(-105%); transition: transform 0.5s var(--ease); background: var(--c-solid); }
      .nav-open .side { transform: none; }
      .nav-open .scrim { display: block; position: fixed; inset: 0; background: rgb(0 0 0 / 0.55); z-index: 25; }
      .burger { display: flex; flex-direction: column; gap: 4px; background: none; border: 0; padding: 8px; cursor: pointer; }
      .burger span { width: 20px; height: 2px; background: #fff; border-radius: 2px; }
      .top { padding: 12px 16px; gap: 10px; }
      .search, .who { display: none; }
      .top-actions { margin-left: auto; }
      .content { padding: 20px 16px 50px; }
    }
  `,
  host: { '(document:keydown.escape)': 'open.set(null)' },
})
export class AdminLayout {
  protected auth = inject(AuthService);
  private admin = inject(AdminService);
  private router = inject(Router);

  protected now = new Date();
  protected q = '';
  protected navOpen = signal(false);
  protected open = signal<'alerts' | 'me' | null>(null);

  private nav = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map((_, i) => i + 1)), { initialValue: 0 });

  // Refreshed on every admin navigation so the badges stay current after shipping orders etc.
  protected stats = rxResource({ params: () => ({ n: this.nav() }), stream: () => this.admin.stats() });
  private partners = rxResource({ params: () => ({ n: this.nav() }), stream: () => this.admin.partners() });

  protected toShip = computed(() => this.stats.value()?.ordersByStatus.processing ?? 0);
  protected awaitingPayment = computed(() => this.stats.value()?.ordersByStatus.pending ?? 0);
  protected lowStock = computed(() => this.stats.value()?.lowStock.length ?? 0);
  protected outForDelivery = computed(() => (this.partners.value() ?? []).reduce((s, p) => s + p.active, 0));
  protected alertCount = computed(() => (this.toShip() ? 1 : 0) + (this.awaitingPayment() ? 1 : 0) + this.lowStock());

  protected pageTitle = computed(() => {
    this.nav();
    let snap: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    let title = '';
    while (snap) {
      if (snap.title) title = snap.title;
      snap = snap.firstChild;
    }
    return title.split(' · ')[0] || 'Dashboard';
  });

  protected initials = computed(() =>
    (this.auth.user()?.name ?? '?')
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
  );

  protected toggle(menu: 'alerts' | 'me') {
    this.open.set(this.open() === menu ? null : menu);
  }

  protected search() {
    const q = this.q.trim();
    this.router.navigate(['/admin/products'], { queryParams: q ? { q } : {} });
  }
}
