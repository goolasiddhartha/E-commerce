import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CatalogService } from '../core/catalog.service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ToastService, errorMessage } from '../core/toast.service';

const AUTH_STYLES = `
  .auth { min-height: 100vh; display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); background: #fff; }
  .form-side { display: flex; flex-direction: column; padding: 32px 48px; }
  .form-wrap { margin: auto; width: 100%; max-width: 400px; }
  .form-wrap h1 { font-size: 1.9rem; margin-bottom: 6px; letter-spacing: -0.02em; }
  .sub { margin: 0 0 26px; }
  .switch { text-align: center; margin-top: 20px; }
  .legal { font-size: 0.78rem; text-align: center; margin-top: 24px; }
  @media (max-width: 900px) {
    .auth { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
    .form-side { padding: 28px 22px; }
    .form-wrap { margin: 0 auto; }
  }
`;

function safeReturnUrl(url: string | undefined, fallback = '/') {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : fallback;
}

@Component({
  selector: 'app-auth-showcase',
  template: `
    <aside class="show">
      <div class="logo"><span class="mark">S</span><span>Shop<b>Cloud</b></span></div>
      <div class="copy">
        <span class="pill">Electronics · Gadgets · Accessories</span>
        <h2>Phones, laptops and audio gear, delivered to your door.</h2>
        <p>Shop genuine devices from Apple, Samsung, Dell, Asus and more. Track every order from checkout to delivery.</p>
      </div>
      <div class="tiles">
        @for (c of categories() ?? []; track c._id) {
          <div class="tile">
            <img [src]="c.image" [alt]="c.name" />
            <span>{{ c.name }}</span>
          </div>
        }
      </div>
      <ul class="perks">
        <li><b>Free shipping</b> on orders over ₹999</li>
        <li><b>Secure checkout</b> with card or cash on delivery</li>
        <li><b>Live order tracking</b> from processing to delivered</li>
      </ul>
    </aside>
  `,
  styles: `
    :host { display: block; }
    .show { height: 100%; min-height: 100vh; box-sizing: border-box; padding: 32px 48px; color: #e0e7ff;
      background: radial-gradient(circle at 85% 10%, rgb(6 182 212 / 0.35), transparent 40%), linear-gradient(150deg, #1e1b4b 0%, #312e81 55%, #4338ca 100%);
      display: flex; flex-direction: column; gap: 28px; }
    .logo { display: flex; align-items: center; gap: 8px; font-size: 1.3rem; color: #fff; }
    .logo b { color: #67e8f9; }
    .mark { width: 34px; height: 34px; border-radius: 10px; background: linear-gradient(135deg, #6366f1, #06b6d4); display: grid; place-items: center; font-weight: 800; }
    .copy { margin-top: auto; }
    .pill { display: inline-block; font-size: 0.78rem; font-weight: 600; padding: 5px 12px; border-radius: 999px; background: rgb(255 255 255 / 0.12); }
    h2 { color: #fff; font-size: 2.1rem; line-height: 1.2; margin: 14px 0 12px; letter-spacing: -0.02em; }
    p { margin: 0; max-width: 480px; color: #c7d2fe; }
    .tiles { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
    .tile { background: #fff; border-radius: 14px; padding: 10px 8px 8px; display: flex; flex-direction: column; align-items: center; gap: 6px; box-shadow: 0 10px 30px rgb(0 0 0 / 0.25); }
    .tile img { width: 100%; aspect-ratio: 1; object-fit: contain; }
    .tile span { font-size: 0.72rem; font-weight: 600; color: #1e1b4b; }
    .perks { list-style: none; padding: 0; margin: 0 0 auto; display: grid; gap: 8px; font-size: 0.92rem; }
    .perks li::before { content: '✓'; color: #67e8f9; font-weight: 800; margin-right: 10px; }
    .perks b { color: #fff; }
    @media (max-width: 900px) {
      .show { min-height: 0; padding: 22px; gap: 16px; }
      .tiles, .perks, p { display: none; }
      .copy { margin-top: 0; }
      h2 { font-size: 1.35rem; margin-bottom: 0; }
    }
  `,
})
class AuthShowcase {
  protected categories = toSignal(inject(CatalogService).categories());
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthShowcase],
  template: `
    <div class="auth">
      <app-auth-showcase />
      <div class="form-side">
      <div class="form-wrap">
        <h1>Welcome back 👋</h1>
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
            <input id="password" class="input" type="password" formControlName="password" autocomplete="current-password" placeholder="Your password" />
          </div>
          <button class="btn btn-lg btn-block" type="submit" [disabled]="form.invalid || busy()">
            {{ busy() ? 'Logging in…' : 'Log in' }}
          </button>
        </form>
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
      this.router.navigateByUrl(safeReturnUrl(this.returnUrl(), user.role === 'admin' ? '/admin' : '/'));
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
        <h1>Create your account</h1>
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
          <button class="btn btn-lg btn-block" type="submit" [disabled]="busy()">
            {{ busy() ? 'Creating account…' : 'Create account' }}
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
