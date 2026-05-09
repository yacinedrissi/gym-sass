import { HttpInterceptorFn, HttpErrorResponse, HttpRequest, HttpHandlerFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';

/**
 * Coordinates token refresh across concurrent requests.
 *
 * <p>When a 401 fires:
 * 1. The first request in flight starts the refresh and sets {@code refreshing = true}.
 * 2. Subsequent 401s queue on {@code refreshSubject} and wait for the new token.
 * 3. On refresh success: all queued requests retry with the new token.
 * 4. On refresh failure: log the user out and propagate the error.
 *
 * <p>Bug history: an earlier version emitted {@code null} on the subject at
 * the start of refresh, but the {@code filter(t => t !== null)} step let
 * the next emission flow as expected. Subsequent refreshes reuse the same
 * subject, so we always reset to {@code null} before kicking off a new round.
 */

let refreshing = false;
const refreshSubject = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.getAccessToken();
  const isAuthEndpoint = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');

  const authed = token && !isAuthEndpoint
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authed).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !isAuthEndpoint && auth.getRefreshToken()) {
        return handle401(authed, next, auth);
      }
      // 401 on refresh endpoint itself = refresh token is invalid; log out
      if (err.status === 401 && req.url.includes('/auth/refresh')) {
        console.warn('[auth] Refresh token rejected; logging out.');
        auth.logout();
      }
      return throwError(() => err);
    })
  );
};

function handle401(req: HttpRequest<unknown>, next: HttpHandlerFn, auth: AuthService): Observable<any> {
  if (!refreshing) {
    refreshing = true;
    refreshSubject.next(null);  // reset so queued requests don't see the previous round's token
    return auth.refresh().pipe(
      switchMap(res => {
        refreshing = false;
        refreshSubject.next(res.accessToken);
        return next(req.clone({ setHeaders: { Authorization: `Bearer ${res.accessToken}` } }));
      }),
      catchError(err => {
        refreshing = false;
        console.warn('[auth] Refresh failed:', err?.status, err?.error?.detail || err?.message);
        auth.logout();
        return throwError(() => err);
      })
    );
  }
  return refreshSubject.pipe(
    filter(t => t !== null),
    take(1),
    switchMap(t => next(req.clone({ setHeaders: { Authorization: `Bearer ${t}` } })))
  );
}
