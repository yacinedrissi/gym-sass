import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { Role } from '../models/models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }
  // Members shouldn't be in the staff shell — bounce them to /portal
  const roles = auth.user()?.roles ?? [];
  const memberOnly = roles.includes('MEMBER') &&
    !roles.some(r => ['GYM_OWNER', 'GYM_STAFF', 'TRAINER', 'SUPER_ADMIN'].includes(r));
  if (memberOnly && !router.getCurrentNavigation()?.finalUrl?.toString().startsWith('/portal')) {
    router.navigate(['/portal']);
    return false;
  }
  return true;
};

/** Use this guard on the /portal route group to ensure only members enter. */
export const portalGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }
  return true;
};

export const roleGuard = (...allowed: Role[]): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }
  if (auth.hasAnyRole(...allowed)) return true;
  router.navigate(['/dashboard']);
  return false;
};
