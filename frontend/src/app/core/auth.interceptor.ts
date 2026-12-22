import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

// Every page except login/register needs a session.
const PUBLIC = /^\/(login|register)(\/|\?|$)/;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();

  const authReq = token && req.url.startsWith('/api/') ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && token && !req.url.startsWith('/api/auth/login')) {
        auth.logout(false);
        if (!PUBLIC.test(router.url)) {
          router.navigate(['/login'], { queryParams: { returnUrl: router.url, expired: 1 } });
        }
      }
      return throwError(() => err);
    })
  );
};
