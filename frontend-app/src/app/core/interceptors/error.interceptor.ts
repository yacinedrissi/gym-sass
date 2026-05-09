import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const snack = inject(MatSnackBar);
  const router = inject(Router);

  return next(req).pipe(
    catchError(err => {
      const status = err?.status;
      if (status === 401 && !req.url.includes('/auth/')) {
        // handled by auth interceptor's refresh flow
      } else if (status === 402) {
        // Gym is suspended due to non-payment
        if (router.url !== '/gym-suspended') {
          router.navigate(['/gym-suspended']);
        }
      } else if (status === 403) {
        snack.open('You do not have permission to do that.', 'Dismiss', { duration: 4000 });
      } else if (status === 0) {
        snack.open('Cannot reach the server.', 'Dismiss', { duration: 4000 });
      } else if (status >= 500) {
        snack.open('Server error. Try again.', 'Dismiss', { duration: 4000 });
      } else if (status === 400 || status === 409) {
        const detail = err?.error?.detail || err?.error?.message || 'Bad request';
        snack.open(detail, 'Dismiss', { duration: 5000 });
      }
      return throwError(() => err);
    })
  );
};
