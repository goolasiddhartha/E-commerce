import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { CatalogService } from '../core/catalog.service';
import { AuthService } from '../core/auth.service';
import { ToastService, errorMessage } from '../core/toast.service';
import { DeviceScene } from '../three/device-scene';
import { ThemeToggle } from '../shared/theme-toggle';

const AUTH_STYLES = `
  .auth { min-height: 100vh; display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); }
  .form-side { position: relative; display: flex; flex-direction: column; padding: 40px 56px; border-left: 1px solid var(--c-border);
    background: linear-gradient(180deg, rgb(var(--ink) / 0.025), transparent); }
  .form-wrap { margin: auto; width: 100%; max-width: 410px; animation: form-in 1s 0.2s both var(--ease); }
  @keyframes form-in { from { opacity: 0; transform: translateY(24px); filter: blur(8px); } }
  .form-wrap h1 { font-size: 2.3rem; margin-bottom: 8px; }
  .sub { margin: 0 0 30px; }
  .switch { text-align: center; margin-top: 22px; }
  .legal { font-size: 0.76rem; text-align: center; margin-top: 26px; color: var(--c-faint); }
  .divider { display: flex; align-items: center; gap: 12px; margin: 22px 0 0; color: var(--c-faint); font-size: 0.76rem; letter-spacing: 0.1em; text-transform: uppercase; }
  .divider::before, .divider::after { content: ''; flex: 1; height: 1px; background: var(--c-border); }
  .pw { position: relative; }
  .pw .input { padding-right: 64px; }
  .pw button { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); background: none; border: 0; color: var(--c-muted); font: inherit; font-size: 0.8rem; cursor: pointer; padding: 6px 8px; border-radius: 8px; }
  .pw button:hover { color: var(--c-strong); background: var(--c-surface-2); }
  .btn-block { margin-top: 6px; }
  @media (max-width: 900px) {
    .auth { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
    .form-side { padding: 28px 22px 40px; border-left: 0; }
    .form-wrap { margin: 0 auto; }
  }
`;

// Where people land after logging in: customers go to the shop, admins to the dashboard.
// A returnUrl of "/" only means the site root was opened, so it is not a real destination.
function safeReturnUrl(url: string | undefined, fallback = '/shop') {
  return url && url !== '/' && url.startsWith('/') && !url.startsWith('//') ? url : fallback;
}

const HEADLINE = 'Phones, laptops and audio gear, delivered to your door.'.split(' ');

@Component({
  selector: 'app-auth-showcase',
  imports: [DeviceScene, RouterLink, ThemeToggle],
  template: `
    <aside class="show">
      <div class="scene">
        @if (products(); as ps) {
          <app-device-scene variant="login" [products]="ps" [hint]="true" (pick)="pick($event)" />
        }
      </div>
      <div class="top">
        <a routerLink="/" class="logo" title="Back to the ShopCloud home page"><span class="mark">S</span><span>Shop<b>Cloud</b></span></a>
        <span class="live"><i></i>{{ categories()?.length ?? 5 }} categories · 35 products in stock</span>
        <app-theme-toggle />
      </div>
      <div class="copy">
        <span class="eyebrow">Electronics · Gadgets · Accessories</span>
        <h2 class="split">
          @for (w of words; track $index) {
            <span class="w"><span [style.--i]="$index">{{ w }}</span></span>{{ ' ' }}
          }
        </h2>
        <ul class="perks">
          <li>🚚 Free shipping over ₹999</li>
          <li>🔒 Card or cash on delivery</li>
          <li>📦 Live order tracking</li>
        </ul>
      </div>
    </aside>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .show { position: relative; height: 100%; min-height: 100vh; padding: 34px 48px; display: flex; flex-direction: column; overflow: hidden; }
    .scene { position: absolute; inset: 0; }
    .scene::after { content: ''; position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(180deg, rgb(var(--paper) / 0.2), transparent 25%, transparent 55%, rgb(var(--paper) / 0.92) 100%); }
    .top, .copy { position: relative; z-index: 1; pointer-events: none; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .logo { pointer-events: auto; color: var(--c-text); display: flex; align-items: center; gap: 10px; font-family: var(--font-display); font-size: 1.35rem; font-weight: 600; }
    .logo b { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .mark { width: 36px; height: 36px; border-radius: 11px; background: var(--grad); display: grid; place-items: center; font-weight: 800; box-shadow: var(--glow); }
    .live { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; font-size: 0.8rem; color: var(--c-muted); padding: 6px 12px; border-radius: 999px; background: rgb(var(--ink) / 0.05); border: 1px solid var(--c-border); backdrop-filter: blur(10px); }
    .live i { width: 7px; height: 7px; border-radius: 50%; background: var(--c-success); box-shadow: 0 0 10px var(--c-success); animation: blink 1.6s infinite; }
    .copy { margin-top: auto; max-width: 600px; }
    h2 { font-size: clamp(2rem, 3.6vw, 3.1rem); line-height: 1.06; margin: 14px 0 20px; }
    .perks { list-style: none; display: flex; gap: 10px; flex-wrap: wrap; padding: 0; margin: 0; }
    .perks li { font-size: 0.84rem; padding: 8px 14px; border-radius: 999px; background: rgb(var(--ink) / 0.06); border: 1px solid var(--c-border); backdrop-filter: blur(10px);
      animation: chip 0.9s 1s both var(--ease); }
    .perks li:nth-child(2) { animation-delay: 1.1s; }
    .perks li:nth-child(3) { animation-delay: 1.2s; }
    @keyframes chip { from { opacity: 0; transform: translateY(14px); } }
    @media (max-width: 900px) {
      .show { min-height: 380px; padding: 20px; }
      .scene { top: 56px; bottom: 96px; }
      .scene::after { display: none; }
      .live, .perks { display: none; }
      h2 { font-size: 1.5rem; margin-bottom: 0; }
    }
  `,
})
class AuthShowcase {
  private catalog = inject(CatalogService);
  private router = inject(Router);
  private toast = inject(ToastService);
  protected words = HEADLINE;
  protected categories = toSignal(this.catalog.categories());
  protected products = toSignal(
    this.catalog
      .products({ featured: true, limit: 8, sort: 'rating' })
      .pipe(
        map((r) => {
          // Phone screen shows a phone, laptop screen shows the rest.
          const items = [...r.items].sort((a, b) => Number(b.name.includes('iPhone')) - Number(a.name.includes('iPhone')));
          return items.map((p) => ({ name: p.name, price: p.price, image: p.images[0] }));
        })
      )
  );

  protected pick(category: string) {
    const name = this.categories()?.find((c) => c.slug === category)?.name ?? 'the store';
    this.toast.show(`Log in to browse ${name}`);
    this.router.navigate(['/login'], { queryParams: { returnUrl: `/shop?category=${category}` } });
  }
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthShowcase],
  template: `
    <div class="auth">
      <app-auth-showcase />
      <div class="form-side">
      <div class="form-wrap">
        <span class="eyebrow">Sign in</span>
        <h1>Welcome <span class="grad-text">back.</span></h1>
        <p class="muted sub">Log in to continue shopping and track your orders.</p>
        @if (expired()) { <div class="alert warning">Your session expired. Please log in again.</div> }
        @if (error()) { <div class="alert error">{{ error() }}</div> }
        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="email">Email</label>
            <input id="email" class="input" type="email" formControlName="email" autocomplete="email" placeholder="you@example.com" />
          </div>
          <div class="field">
            <label for="password">Password</label>
            <div class="pw">
              <input id="password" class="input" [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" placeholder="Your password" />
              <button type="button" (click)="showPw.set(!showPw())">{{ showPw() ? 'Hide' : 'Show' }}</button>
            </div>
          </div>
          <button class="btn btn-lg btn-block" type="submit" [disabled]="form.invalid || busy()" data-magnetic="0.15">
            {{ busy() ? 'Logging in…' : 'Log in →' }}
          </button>
        </form>
        <div class="divider">New here</div>
        <p class="switch muted">New to ShopCloud? <a routerLink="/register" [queryParams]="{ returnUrl: returnUrl() }">Create an account</a></p>
        <p class="legal muted">Payments in this demo store are simulated. No real card is charged.</p>
      </div>
      </div>
    </div>
  `,
  styles: AUTH_STYLES,
})
export class LoginPage {
  readonly returnUrl = input<string>();
  readonly expiredParam = input<string>(undefined, { alias: 'expired' });
  protected expired = computed(() => this.expiredParam() === '1');

  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);
  protected busy = signal(false);
  protected error = signal('');
  protected showPw = signal(false);

  protected form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected async submit() {
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { email, password } = this.form.getRawValue();
      const { user } = await firstValueFrom(this.auth.login(email, password));
      this.toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      this.router.navigateByUrl(safeReturnUrl(this.returnUrl(), this.auth.homeFor(user)));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, AuthShowcase],
  template: `
    <div class="auth">
      <app-auth-showcase />
      <div class="form-side">
      <div class="form-wrap">
        <span class="eyebrow">Join ShopCloud</span>
        <h1>Create your <span class="grad-text">account.</span></h1>
        <p class="muted sub">It takes less than a minute. Save your address, check out faster and follow your deliveries.</p>
        @if (error()) { <div class="alert error">{{ error() }}</div> }
        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="name">Full name</label>
            <input id="name" class="input" formControlName="name" autocomplete="name" />
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" class="input" type="email" formControlName="email" autocomplete="email" />
            @if (form.controls.email.touched && form.controls.email.invalid) { <span class="error">Enter a valid email</span> }
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input id="password" class="input" type="password" formControlName="password" autocomplete="new-password" />
            <span class="hint">At least 6 characters</span>
          </div>
          <div class="field">
            <label for="confirm">Confirm password</label>
            <input id="confirm" class="input" type="password" formControlName="confirm" autocomplete="new-password" />
            @if (form.controls.confirm.touched && mismatch()) { <span class="error">Passwords do not match</span> }
          </div>
          <button class="btn btn-lg btn-block" type="submit" [disabled]="busy()" data-magnetic="0.15">
            {{ busy() ? 'Creating account…' : 'Create account →' }}
          </button>
        </form>
        <p class="switch muted">Already have an account? <a routerLink="/login" [queryParams]="{ returnUrl: returnUrl() }">Log in</a></p>
      </div>
      </div>
    </div>
  `,
  styles: AUTH_STYLES,
})
export class RegisterPage {
  readonly returnUrl = input<string>();

  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);
  protected busy = signal(false);
  protected error = signal('');

  protected form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirm: ['', Validators.required],
  });

  protected mismatch() {
    const { password, confirm } = this.form.getRawValue();
    return password !== confirm;
  }

  protected async submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.mismatch()) {
      this.error.set(this.mismatch() ? 'Passwords do not match' : 'Please fill in all fields correctly');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const { name, email, password } = this.form.getRawValue();
      await firstValueFrom(this.auth.register(name, email, password));
      this.toast.success('Account created — welcome to ShopCloud!');
      this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
