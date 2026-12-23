import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { switchMap } from 'rxjs';
import { SessionService } from './session.service';

/** Añade el token solo a las llamadas a la API propia (rutas relativas "api/..."). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('api/')) {
    return next(req);
  }
  return inject(SessionService)
    .accessToken()
    .pipe(
      switchMap((token) => next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))),
    );
};
