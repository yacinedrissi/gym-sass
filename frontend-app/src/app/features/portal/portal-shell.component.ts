import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService } from '@core/auth/auth.service';
import { MeApi, WhoAmIResponse } from '@core/services/me.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { I18nService } from '@core/i18n/i18n.service';
import { SettingsMenuComponent } from '@core/theme/settings-menu.component';

interface PortalNavItem { labelKey: string; icon: string; path: string; }

@Component({
  selector: 'app-portal-shell',
  standalone: true,
  imports: [
    CommonModule, RouterLink, RouterLinkActive, RouterOutlet,
    MatIconModule, MatMenuModule,
    TranslatePipe, SettingsMenuComponent,
  ],
  template: `
    <div class="portal-shell">

      <!-- Top header -->
      <header class="portal-topbar">
        <div class="portal-brand">
          <div class="portal-logo">
            <mat-icon>fitness_center</mat-icon>
          </div>
          <p class="portal-brand-name">{{ 'app.name' | t }}</p>
        </div>

        <div class="portal-top-actions">
          <app-settings-menu></app-settings-menu>

          @if (me(); as m) {
            <button [matMenuTriggerFor]="userMenu" class="portal-user">
              <span class="portal-avatar">{{ initials(m) }}</span>
              <div class="portal-user-meta">
                <p class="portal-user-name">{{ m.firstName }}</p>
                <p class="portal-user-code">{{ m.memberCode }}</p>
              </div>
            </button>
            <mat-menu #userMenu="matMenu" xPosition="before">
              <button mat-menu-item (click)="logout()">
                <mat-icon>logout</mat-icon>
                <span>{{ 'nav.logout' | t }}</span>
              </button>
            </mat-menu>
          }
        </div>
      </header>

      <!-- Desktop top nav -->
      <nav class="portal-nav-desktop">
        @for (item of nav; track item.path) {
          <a [routerLink]="item.path" routerLinkActive="portal-nav-link-active"
             [routerLinkActiveOptions]="{ exact: item.path === '/portal' }"
             class="portal-nav-link">
            <mat-icon>{{ item.icon }}</mat-icon>
            <span>{{ item.labelKey | t }}</span>
          </a>
        }
      </nav>

      <!-- Content -->
      <main class="portal-content">
        <router-outlet />
      </main>

      <!-- Mobile bottom nav -->
      <nav class="portal-nav-mobile">
        @for (item of nav; track item.path) {
          <a [routerLink]="item.path" routerLinkActive="portal-nav-bottom-active"
             [routerLinkActiveOptions]="{ exact: item.path === '/portal' }"
             class="portal-nav-bottom">
            <mat-icon>{{ item.icon }}</mat-icon>
            <span>{{ item.labelKey | t }}</span>
          </a>
        }
      </nav>
    </div>
  `,
  styles: [`
    .portal-shell {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      background: var(--bg);
    }

    .portal-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 20px;
      background: var(--bg-elevated);
      border-bottom: 1px solid var(--border);
      position: sticky; top: 0; z-index: 20;
    }
    .portal-brand { display: flex; align-items: center; gap: 10px; }
    .portal-logo {
      width: 32px; height: 32px;
      border-radius: 8px;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
    }
    .portal-logo mat-icon { font-size: 18px; height: 18px; width: 18px; }
    .portal-brand-name { font-size: 15px; font-weight: 700; color: var(--text); margin: 0; }

    .portal-top-actions { display: flex; align-items: center; gap: 6px; }

    /* Avatar trigger */
    .portal-user {
      display: flex; align-items: center; gap: 10px;
      padding: 6px 10px 6px 6px;
      background: transparent; border: none; border-radius: var(--radius);
      cursor: pointer; font-family: inherit;
    }
    html[dir="rtl"] .portal-user { padding: 6px 6px 6px 10px; }
    .portal-user:hover { background: var(--bg-hover); }
    .portal-avatar {
      width: 32px; height: 32px;
      border-radius: 50%;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 600;
    }
    .portal-user-meta { text-align: start; }
    .portal-user-name { font-size: 13px; font-weight: 600; color: var(--text); margin: 0; line-height: 1.2; }
    .portal-user-code { font-size: 11px; font-family: var(--font-mono); color: var(--text-muted); margin: 0; line-height: 1.2; }

    /* Desktop nav (hidden on mobile) */
    .portal-nav-desktop {
      display: flex;
      gap: 4px;
      padding: 8px 20px;
      background: var(--bg-elevated);
      border-bottom: 1px solid var(--border);
      max-width: 800px;
      margin: 0 auto;
      width: 100%;
      box-sizing: border-box;
    }
    .portal-nav-link {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px;
      border-radius: var(--radius);
      color: var(--text-muted);
      text-decoration: none;
      font-size: 13px;
      font-weight: 500;
      transition: all 0.15s;
    }
    .portal-nav-link:hover { background: var(--bg-hover); color: var(--text); }
    .portal-nav-link mat-icon { font-size: 18px; height: 18px; width: 18px; }
    .portal-nav-link-active {
      background: var(--accent-soft);
      color: var(--accent-text);
    }

    /* Content area */
    .portal-content {
      flex: 1;
      max-width: 800px;
      width: 100%;
      margin: 0 auto;
      box-sizing: border-box;
      padding-bottom: 80px; /* room for mobile bottom nav */
    }

    /* Mobile bottom nav (hidden on desktop) */
    .portal-nav-mobile {
      display: none;
      position: fixed;
      bottom: 0;
      left: 0; right: 0;
      background: var(--bg-elevated);
      border-top: 1px solid var(--border);
      z-index: 30;
      box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.04);
    }
    .portal-nav-bottom {
      flex: 1;
      display: flex; flex-direction: column; align-items: center; gap: 2px;
      padding: 8px 4px 10px;
      color: var(--text-muted);
      text-decoration: none;
      font-size: 11px;
      font-weight: 500;
    }
    .portal-nav-bottom mat-icon { font-size: 22px; height: 22px; width: 22px; }
    .portal-nav-bottom-active { color: var(--accent-text); }

    @media (max-width: 768px) {
      .portal-nav-desktop { display: none; }
      .portal-nav-mobile { display: flex; }
      .portal-content { padding-bottom: 80px; }
      .portal-user-meta { display: none; }
    }
  `],
})
export class PortalShellComponent implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);
  private api = inject(MeApi);
  i18n = inject(I18nService);

  me = signal<WhoAmIResponse | null>(null);

  nav: PortalNavItem[] = [
    { labelKey: 'portal.home',    icon: 'home',        path: '/portal' },
    { labelKey: 'portal.classes', icon: 'event_note',  path: '/portal/classes' },
    { labelKey: 'portal.body',    icon: 'monitoring',  path: '/portal/body' },
    { labelKey: 'portal.bills',   icon: 'receipt_long', path: '/portal/bills' },
  ];

  ngOnInit(): void {
    this.api.whoami().subscribe(m => this.me.set(m));
  }

  initials(m: WhoAmIResponse): string {
    return ((m.firstName?.[0] ?? '') + (m.lastName?.[0] ?? '')).toUpperCase();
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
