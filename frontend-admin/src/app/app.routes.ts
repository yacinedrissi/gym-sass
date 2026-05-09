import { Routes } from '@angular/router';
import { superAdminGuard } from './core/guards/super-admin.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [superAdminGuard],
    loadComponent: () => import('./features/layout/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', redirectTo: 'overview', pathMatch: 'full' },
      {
        path: 'overview',
        loadComponent: () => import('./features/stats/overview.component').then(m => m.OverviewComponent),
      },
      {
        path: 'gyms',
        loadComponent: () => import('./features/gyms/gyms-list.component').then(m => m.GymsListComponent),
      },
      {
        path: 'gyms/:id',
        loadComponent: () => import('./features/gyms/gym-detail.component').then(m => m.GymDetailComponent),
      },
      {
        path: 'users',
        loadComponent: () => import('./features/users/admin-users.component').then(m => m.AdminUsersComponent),
      },
      {
        path: 'billing',
        loadComponent: () => import('./features/billing/platform-billing.component').then(m => m.PlatformBillingComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'overview' },
];
