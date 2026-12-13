import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

const TOKEN_KEY = 'epq_access_token';

/** Evita redirecciones repetidas cuando varias peticiones fallan con 401 a la vez. */
let redirigiendo = false;

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (typeof localStorage === 'undefined') {
    return next(request);
  }

  const token = localStorage.getItem(TOKEN_KEY);
  if (!token || request.url.endsWith('/api/v1/auth/login')) {
    return next(request);
  }

  const router = inject(Router);

  return next(request.clone({
    setHeaders: { Authorization: `Bearer ${token}` }
  })).pipe(
    catchError((error: unknown) => {
      // Token vencido o invalido: se limpia la sesion y se vuelve al login.
      if (error instanceof HttpErrorResponse && error.status === 401) {
        localStorage.removeItem(TOKEN_KEY);

        if (!redirigiendo && !router.url.startsWith('/login')) {
          redirigiendo = true;
          const returnUrl = router.url;
          void router
            .navigate(['/login'], { queryParams: { returnUrl } })
            .finally(() => {
              redirigiendo = false;
            });
        }
      }
      return throwError(() => error);
    })
  );
};
