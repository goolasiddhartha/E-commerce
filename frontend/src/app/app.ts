import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Header } from './layout/header';
import { Footer } from './layout/footer';
import { Toasts } from './shared/toasts';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, Toasts],
  template: `
    @if (!bare()) { <app-header /> }
    <main class="main">
      <router-outlet />
    </main>
    @if (!bare()) { <app-footer /> }
    <app-toasts />
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100vh; }
    .main { flex: 1; }
  `,
})
export class App {
  private router = inject(Router);
  // Login and sign-up are full-screen pages without the store chrome.
  protected bare = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => /^\/(login|register)(\/|\?|$)/.test(e.urlAfterRedirects))
    ),
    { initialValue: true }
  );

  constructor() {
    const auth = inject(AuthService);
    if (auth.isLoggedIn()) auth.refreshMe().subscribe({ error: () => {} });
  }
}
