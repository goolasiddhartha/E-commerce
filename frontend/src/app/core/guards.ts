import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';

const toLogin = (url: string) => inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: url } });

/**
 * Each role has its own app: customers (and admins previewing it) use the store,
 * admins the admin console, delivery partners the delivery app.
 * Anyone who opens another role's area is sent back to their own start screen.
 */
function roleGuard(allowed: Role[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const role = auth.role();
    if (!auth.isLoggedIn() || !role) return toLogin(state.url);
    return allowed.includes(role) ? true : inject(Router).createUrlTree([auth.homeFor()]);
  };
}

export const authGuard = roleGuard(['customer', 'admin']);
export const adminGuard = roleGuard(['admin']);
export const deliveryGuard = roleGuard(['delivery']);

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (!auth.isLoggedIn()) return true;
  return inject(Router).createUrlTree([auth.homeFor()]);
};
