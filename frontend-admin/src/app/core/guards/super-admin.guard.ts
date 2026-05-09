import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';

/**
 * The super-admin app is exclusively for SUPER_ADMIN users.
 * Anyone else is bounced to the login screen with a logout.
 */
export const superAdminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }
  if (!auth.hasRole('SUPER_ADMIN')) {
    auth.logout();
    return false;
  }
  return true;
};
