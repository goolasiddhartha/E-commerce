import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="container page admin">
      <aside class="side">
        <div class="title">Admin panel</div>
        <nav>
          <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Dashboard</a>
          <a routerLink="/admin/products" routerLinkActive="active">Products</a>
          <a routerLink="/admin/categories" routerLinkActive="active">Categories</a>
          <a routerLink="/admin/orders" routerLinkActive="active">Orders</a>
          <a routerLink="/admin/users" routerLinkActive="active">Users</a>
        </nav>
        <a routerLink="/" class="small back">← Back to store</a>
      </aside>
      <section class="content">
        <router-outlet />
      </section>
    </div>
  `,
  styles: `
    .admin { display: grid; grid-template-columns: 210px 1fr; gap: 28px; align-items: start; }
    .side { position: sticky; top: 86px; background: #fff; border: 1px solid var(--c-border); border-radius: var(--radius); padding: 14px; }
    .title { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--c-muted); font-weight: 700; padding: 6px 10px 10px; }
    nav { display: flex; flex-direction: column; gap: 2px; }
    nav a { padding: 9px 12px; border-radius: 8px; color: var(--c-text); font-weight: 500; text-decoration: none; }
    nav a:hover { background: #f3f4f6; }
    nav a.active { background: var(--c-primary-50); color: var(--c-primary); }
    .back { display: block; padding: 12px 10px 4px; }
    .content { min-width: 0; }
    @media (max-width: 860px) {
      .admin { grid-template-columns: 1fr; }
      .side { position: static; }
      nav { flex-direction: row; flex-wrap: wrap; }
    }
  `,
})
export class AdminLayout {}
