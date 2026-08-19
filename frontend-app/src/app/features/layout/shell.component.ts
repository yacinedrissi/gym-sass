import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService } from '@core/auth/auth.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { I18nService } from '@core/i18n/i18n.service';
import { SettingsMenuComponent } from '@core/theme/settings-menu.component';
import { AlertBellComponent } from '../../shared/alert-bell.component';

interface NavItem {
  /** i18n key — looked up at render time via the t pipe. */
  labelKey: string;
  icon: string;
  path: string;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    CommonModule, RouterLink, RouterLinkActive, RouterOutlet,
    MatIconModule, MatMenuModule,
    TranslatePipe, SettingsMenuComponent, AlertBellComponent,
  ],
  template: `
    <div class="shell">

      <!-- Sidebar -->
      <aside class="sidebar" [class.sidebar-collapsed]="collapsed()">

        <!-- Brand -->
        <div class="sidebar-brand">
          <div class="brand-mark">
            <mat-icon>fitness_center</mat-icon>
          </div>
          @if (!collapsed()) {
            <div class="brand-text">
              <p class="brand-name">{{ 'app.name' | t }}</p>
              <p class="brand-sub">{{ 'app.tagline' | t }}</p>
            </div>
          }
        </div>

        <!-- Nav links -->
        <nav class="sidebar-nav">
          @for (item of nav; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="nav-link-active"
              class="nav-link"
              [title]="item.labelKey | t">
              <mat-icon class="nav-link-icon">{{ item.icon }}</mat-icon>
              @if (!collapsed()) {
                <span class="nav-link-label">{{ item.labelKey | t }}</span>
              }
            </a>
          }
        </nav>

        <!-- Collapse toggle -->
        <button class="sidebar-collapse" (click)="collapsed.set(!collapsed())"
                [attr.aria-label]="(collapsed() ? 'common.expand' : 'common.collapse') | t">
          <mat-icon class="rtl-flip">
            {{ collapsed() ? 'chevron_right' : 'chevron_left' }}
          </mat-icon>
        </button>
      </aside>

      <!-- Main column -->
      <div class="main-col">

        <!-- Top bar -->
        <header class="topbar">
          <div class="topbar-left">
            <!-- Search bar (visual only, hooks up later) -->
            <div class="topbar-search">
              <mat-icon class="topbar-search-icon">search</mat-icon>
              <input class="topbar-search-input" [placeholder]="'common.search' | t" type="search">
            </div>
          </div>

          <div class="topbar-right">
            <app-alert-bell></app-alert-bell>
            <app-settings-menu></app-settings-menu>

            <!-- User menu -->
            <button [matMenuTriggerFor]="userMenu" class="user-trigger" [attr.aria-label]="firstName()">
              <span class="user-avatar">{{ initials() }}</span>
              <div class="user-meta">
                <p class="user-name">{{ firstName() }}</p>
                <p class="user-role">{{ primaryRole() }}</p>
              </div>
              <mat-icon class="user-chevron">expand_more</mat-icon>
            </button>
            <mat-menu #userMenu="matMenu" xPosition="before">
              <button mat-menu-item (click)="logout()">
                <mat-icon>logout</mat-icon>
                <span>{{ 'nav.logout' | t }}</span>
              </button>
            </mat-menu>
          </div>
        </header>

        <!-- Content -->
        <main class="content">
          <router-outlet />
        </main>

      </div>
    </div>
  `,
  styles: [`
    .shell {
      display: flex;
      min-height: 100vh;
      background: var(--bg);
    }

    /* ---- Sidebar ----------------------------------------------------- */
    .sidebar {
      display: flex;
      flex-direction: column;
      width: 240px;
      background: var(--bg-elevated);
      border-inline-end: 1px solid var(--border);
      transition: width 0.2s ease;
      position: relative;
    }
    .sidebar-collapsed { width: 72px; }

    .sidebar-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 18px 16px;
      border-bottom: 1px solid var(--border);
      min-height: 64px;
    }
    .brand-mark {
      width: 36px; height: 36px;
      border-radius: 8px;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .brand-mark mat-icon { font-size: 20px; height: 20px; width: 20px; }
    .brand-text { min-width: 0; }
    .brand-name {
      font-size: 14px; font-weight: 700; color: var(--text);
      margin: 0;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .brand-sub {
      font-size: 11px; color: var(--text-muted);
      margin: 0;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    .sidebar-nav {
      flex: 1;
      padding: 10px 8px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      overflow-y: auto;
    }
    .nav-link {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 9px 12px;
      border-radius: var(--radius);
      color: var(--text-muted);
      text-decoration: none;
      font-size: 14px;
      font-weight: 500;
      transition: background 0.15s, color 0.15s;
    }
    .nav-link:hover {
      background: var(--bg-hover);
      color: var(--text);
    }
    .nav-link-active {
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    .nav-link-icon { font-size: 20px; height: 20px; width: 20px; flex-shrink: 0; }
    .nav-link-label { white-space: nowrap; overflow: hidden; }

    .sidebar-collapse {
      position: absolute;
      bottom: 16px;
      inset-inline-end: -12px;
      width: 24px; height: 24px;
      border-radius: 50%;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      box-shadow: var(--shadow-sm);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      color: var(--text-muted);
    }
    .sidebar-collapse:hover { color: var(--text); }
    .sidebar-collapse mat-icon { font-size: 16px; height: 16px; width: 16px; }

    /* ---- Main col ---------------------------------------------------- */
    .main-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 24px;
      background: var(--bg-elevated);
      border-bottom: 1px solid var(--border);
      gap: 16px;
      min-height: 64px;
    }

    .topbar-search {
      position: relative;
      width: 320px;
      max-width: 100%;
    }
    .topbar-search-icon {
      position: absolute;
      inset-inline-start: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text-faint);
      font-size: 18px; height: 18px; width: 18px;
      pointer-events: none;
    }
    .topbar-search-input {
      width: 100%;
      padding: 8px 12px;
      padding-inline-start: 36px;
      border-radius: var(--radius);
      background: var(--bg-subtle);
      border: 1px solid transparent;
      color: var(--text);
      font-size: 14px;
      font-family: inherit;
      transition: all 0.15s;
    }
    .topbar-search-input::placeholder { color: var(--text-faint); }
    .topbar-search-input:focus {
      outline: none;
      background: var(--bg-elevated);
      border-color: var(--accent);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 15%, transparent);
    }

    .topbar-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* User trigger */
    .user-trigger {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 8px 6px 6px;
      border-radius: var(--radius);
      background: transparent;
      border: 1px solid transparent;
      cursor: pointer;
      font-family: inherit;
    }
    html[dir="rtl"] .user-trigger { padding: 6px 6px 6px 8px; }
    .user-trigger:hover {
      background: var(--bg-hover);
    }
    .user-avatar {
      width: 32px; height: 32px;
      border-radius: 50%;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 600;
      flex-shrink: 0;
    }
    .user-meta { text-align: start; }
    .user-name { font-size: 13px; font-weight: 600; color: var(--text); margin: 0; line-height: 1.2; }
    .user-role { font-size: 11px; color: var(--text-muted); margin: 0; line-height: 1.2; }
    .user-chevron { font-size: 18px; height: 18px; width: 18px; color: var(--text-muted); }

    /* ---- Content area ----------------------------------------------- */
    .content {
      flex: 1;
      overflow-y: auto;
      background: var(--bg);
    }

    /* Mobile — sidebar collapses by default below 900px (handled in TS) */
    @media (max-width: 768px) {
      .sidebar { width: 72px; }
      .brand-text, .nav-link-label { display: none; }
      .topbar-search { display: none; }
      .user-meta { display: none; }
    }
  `],
})
export class ShellComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  i18n = inject(I18nService); // referenced so template re-renders on lang change

  collapsed = signal(false);

  nav: NavItem[] = [
    { labelKey: 'nav.dashboard',     icon: 'dashboard',         path: '/dashboard' },
    { labelKey: 'nav.members',       icon: 'people_outline',    path: '/members' },
    { labelKey: 'nav.invoices',      icon: 'receipt_long',      path: '/invoices' },
    { labelKey: 'nav.plans',         icon: 'card_membership',   path: '/plans' },
    { labelKey: 'nav.schedule',      icon: 'event_note',        path: '/schedule' },
    { labelKey: 'nav.training',      icon: 'sports_martial_arts', path: '/training/trainers' },
    { labelKey: 'nav.checkin',       icon: 'qr_code_scanner',   path: '/check-in' },
    { labelKey: 'nav.access',        icon: 'fingerprint',       path: '/access' },
    { labelKey: 'nav.kiosk',         icon: 'tablet_mac',        path: '/kiosk' },
    { labelKey: 'nav.notifications', icon: 'sms',               path: '/notifications' },
    { labelKey: 'nav.users',         icon: 'admin_panel_settings', path: '/users' },
    { labelKey: 'nav.gym_settings',  icon: 'settings',          path: '/gym-settings' },
    { labelKey: 'nav.help',          icon: 'help_outline',      path: '/help' },
  ];

  user = computed(() => this.auth.user());

  firstName = computed(() => this.user()?.firstName ?? this.i18n.t('common.user'));

  initials = computed(() => {
    const u = this.user();
    if (!u) return '?';
    return ((u.firstName?.[0] ?? '') + (u.lastName?.[0] ?? '')).toUpperCase();
  });

  /** Localized label for the user's most senior role. The role labels live
   *  under role.* in the i18n bundles. */
  primaryRole = computed(() => {
    // Read i18n.version() so this re-evaluates when the language changes.
    this.i18n.version();
    const roles = this.user()?.roles ?? [];
    const order = ['SUPER_ADMIN', 'GYM_OWNER', 'GYM_STAFF', 'TRAINER', 'MEMBER'];
    for (const r of order) if (roles.includes(r as any)) {
      return this.i18n.t('role.' + r);
    }
    return '';
  });

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
