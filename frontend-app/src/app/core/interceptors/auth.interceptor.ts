import { HttpInterceptorFn, HttpErrorResponse, HttpRequest, HttpHandlerFn, HttpContextToken } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';

/**
 * Coordinates token refresh across concurrent requests.
 *
 * <p>When a 401 fires (or 403 — see below):
 * 1. The first request in flight starts the refresh and sets {@code refreshing = true}.
 * 2. Subsequent 401s queue on {@code refreshSubject} and wait for the new token.
 * 3. On refresh success: all queued requests retry with the new token.
 * 4. On refresh failure: log the user out and propagate the error.
 *
 * <p>About 403: ideally an expired JWT returns 401, and 403 is reserved for
 * "you're authenticated but lack permission". With Spring Security configured
 * properly that's true — but earlier versions returned 403 in both cases. As
 * a defensive measure, we *also* try a refresh on 403 IF we have a refresh
 * token AND this request hasn't been retried yet. If the retry still fails,
 * we let the 403 bubble up.
 *
 * <p>The retry guard uses an {@link HttpContextToken} so we don't infinite
 * loop on a request that genuinely 403s (e.g. a member trying to read
 * /admin/...). Without this guard a stable 403 would refresh tokens once
 * (harmless) and then return the 403 anyway.
 */

/** Marks a request as already retried after a refresh, so we don't loop. */
const RETRIED = new HttpContextToken<boolean>(() => false);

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
      const isRetryable = (err.status === 401 || err.status === 403)
                          && !isAuthEndpoint
                          && !req.context.get(RETRIED)
                          && !!auth.getRefreshToken();
      if (isRetryable) {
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
  // Mark this request as already retried so we don't bounce around on a
  // stable 403 (real permission denial).
  const retryReq = req.clone({ context: req.context.set(RETRIED, true) });

  if (!refreshing) {
    refreshing = true;
    refreshSubject.next(null);  // reset so queued requests don't see the previous round's token
    return auth.refresh().pipe(
      switchMap(res => {
        refreshing = false;
        refreshSubject.next(res.accessToken);
        return next(retryReq.clone({ setHeaders: { Authorization: `Bearer ${res.accessToken}` } }));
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
    switchMap(t => next(retryReq.clone({ setHeaders: { Authorization: `Bearer ${t}` } })))
  );
}
