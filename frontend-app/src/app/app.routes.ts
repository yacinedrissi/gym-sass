import { Routes } from '@angular/router';
import { authGuard, portalGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'kiosk',
    loadComponent: () => import('./features/kiosk/kiosk.component').then(m => m.KioskComponent),
  },
  {
    path: 'gym-suspended',
    loadComponent: () => import('./features/suspended/gym-suspended.component').then(m => m.GymSuspendedComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/layout/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
      },
      {
        path: 'members',
        loadComponent: () => import('./features/members/members-list.component').then(m => m.MembersListComponent),
      },
      {
        path: 'members/:id',
        loadComponent: () => import('./features/members/member-detail.component').then(m => m.MemberDetailComponent),
      },
      {
        path: 'plans',
        loadComponent: () => import('./features/plans/plans.component').then(m => m.PlansComponent),
      },
      {
        path: 'check-in',
        loadComponent: () => import('./features/checkins/checkin.component').then(m => m.CheckinComponent),
      },
      {
        path: 'schedule',
        loadComponent: () => import('./features/schedule/schedule.component').then(m => m.ScheduleComponent),
      },
      {
        path: 'training/trainers',
        loadComponent: () => import('./features/training/trainers.component').then(m => m.TrainersComponent),
      },
      {
        path: 'training/trainers/:id',
        loadComponent: () => import('./features/training/trainer-detail.component').then(m => m.TrainerDetailComponent),
      },
      {
        path: 'training/earnings',
        loadComponent: () => import('./features/training/trainer-earnings.component').then(m => m.TrainerEarningsComponent),
      },
      {
        path: 'gym-settings',
        loadComponent: () => import('./features/settings/gym-settings.component').then(m => m.GymSettingsComponent),
      },
      {
        path: 'help',
        loadComponent: () => import('./features/help/help.component').then(m => m.HelpComponent),
      },
      {
        path: 'access',
        loadComponent: () => import('./features/access/access.component').then(m => m.AccessComponent),
      },
      {
        path: 'users',
        loadComponent: () => import('./features/users/users-list.component').then(m => m.UsersListComponent),
      },
      {
        path: 'invoices',
        loadComponent: () => import('./features/invoices/invoices-list.component').then(m => m.InvoicesListComponent),
      },
      {
        path: 'invoices/new',
        loadComponent: () => import('./features/invoices/invoice-edit.component').then(m => m.InvoiceEditComponent),
      },
      {
        path: 'invoices/:id',
        loadComponent: () => import('./features/invoices/invoice-detail.component').then(m => m.InvoiceDetailComponent),
      },
      {
        path: 'invoices/:id/edit',
        loadComponent: () => import('./features/invoices/invoice-edit.component').then(m => m.InvoiceEditComponent),
      },
      {
        path: 'notifications',
        loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent),
      },
    ],
  },
  {
    path: 'portal',
    canActivate: [portalGuard],
    loadComponent: () => import('./features/portal/portal-shell.component').then(m => m.PortalShellComponent),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/portal/portal-home.component').then(m => m.PortalHomeComponent),
      },
      {
        path: 'classes',
        loadComponent: () => import('./features/portal/portal-classes.component').then(m => m.PortalClassesComponent),
      },
      {
        path: 'body',
        loadComponent: () => import('./features/portal/portal-body.component').then(m => m.PortalBodyComponent),
      },
      {
        path: 'bills',
        loadComponent: () => import('./features/portal/portal-bills.component').then(m => m.PortalBillsComponent),
      },
      {
        path: 'bills/:id/pay',
        loadComponent: () => import('./features/portal/portal-pay.component').then(m => m.PortalPayComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
