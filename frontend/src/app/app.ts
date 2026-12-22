import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Header } from './layout/header';
import { Footer } from './layout/footer';
import { Toasts } from './shared/toasts';
import { Cursor } from './motion/cursor';
import { Preloader } from './motion/preloader';
import { MotionService } from './motion/motion.service';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, Toasts, Cursor, Preloader],
  template: `
    @if (!bare()) { <app-header /> }
    <main class="main">
      <router-outlet />
    </main>
    @if (!bare()) { <app-footer /> }
    <app-toasts />
    <app-cursor />
    <app-preloader />
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100vh; }
    .main { flex: 1; }
  `,
})
export class App {
  private router = inject(Router);
  // The store header and footer belong to the signed-in storefront only. The public landing page,
  // login, the admin console and the delivery app are full-screen pages with their own navigation.
  protected bare = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => /^\/(login|register|admin|delivery)(\/|\?|$)|^\/?([?#]|$)/.test(e.urlAfterRedirects))
    ),
    { initialValue: true }
  );

  constructor() {
    inject(MotionService).init();
    const auth = inject(AuthService);
    if (auth.isLoggedIn()) auth.refreshMe().subscribe({ error: () => {} });
  }
}
