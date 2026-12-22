import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { Address, AuthResponse, User } from './models';

const TOKEN_KEY = 'shopcloud.token';
const USER_KEY = 'shopcloud.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private readonly _user = signal<User | null>(readStoredUser());
  private readonly _token = signal<string | null>(localStorage.getItem(TOKEN_KEY));

  readonly user = this._user.asReadonly();
  readonly token = this._token.asReadonly();
  readonly isLoggedIn = computed(() => !!this._token() && !!this._user());
  readonly isAdmin = computed(() => this._user()?.role === 'admin');
  readonly isDelivery = computed(() => this._user()?.role === 'delivery');
  readonly role = computed(() => this._user()?.role ?? null);

  /** The screen each kind of user starts on after logging in. */
  homeFor(user: User | null = this._user()): string {
    if (user?.role === 'admin') return '/admin';
    if (user?.role === 'delivery') return '/delivery';
    return '/shop';
  }

  register(name: string, email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/register', { name, email, password }).pipe(tap((r) => this.setSession(r)));
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password }).pipe(tap((r) => this.setSession(r)));
  }

  refreshMe(): Observable<{ user: User }> {
    return this.http.get<{ user: User }>('/api/auth/me').pipe(
      tap(({ user }) => {
        this._user.set(user);
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      })
    );
  }

  updateProfile(body: {
    name?: string;
    email?: string;
    currentPassword?: string;
    newPassword?: string;
    shippingAddress?: Address;
  }): Observable<AuthResponse> {
    return this.http.put<AuthResponse>('/api/auth/me', body).pipe(tap((r) => this.setSession(r)));
  }

  logout(redirect = true) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._token.set(null);
    this._user.set(null);
    if (redirect) this.router.navigateByUrl('/');
  }

  private setSession({ user, token }: AuthResponse) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this._token.set(token);
    this._user.set(user);
  }
}

function readStoredUser(): User | null {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}
