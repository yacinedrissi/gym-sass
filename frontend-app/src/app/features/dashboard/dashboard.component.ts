import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MemberApi } from '@core/services/member.api';
import { NotificationApi } from '@core/services/notification.api';
import { MemberStats } from '@core/models/models';
import { AuthService } from '@core/auth/auth.service';
import { I18nService } from '@core/i18n/i18n.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

interface StatCard {
  labelKey: string;
  value: number;
  icon: string;
  trend?: string;
  tone: 'default' | 'success' | 'warning' | 'danger';
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="page">

      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">
            {{ 'dashboard.greeting' | t:{ name: firstName() } }}
          </h1>
          <p class="page-sub">{{ 'dashboard.today' | t:{ date: today() } }}</p>
        </div>
      </header>

      @if (expiringCount() > 0) {
        <a routerLink="/notifications" class="alert-banner">
          <mat-icon class="alert-icon">warning_amber</mat-icon>
          <div class="alert-text">
            <p class="alert-title">{{ 'dashboard.alert.expiring' | t:{ count: expiringCount() } }}</p>
            <p class="alert-sub">{{ 'dashboard.alert.expiring_sub' | t }}</p>
          </div>
          <mat-icon class="alert-chevron rtl-flip">chevron_right</mat-icon>
        </a>
      }

      <!-- Stat tiles -->
      @if (loading()) {
        <div class="loading-block"><mat-spinner diameter="32"></mat-spinner></div>
      } @else {
        <section class="stat-grid">
          @for (s of stats(); track s.labelKey) {
            <div class="stat-card" [attr.data-tone]="s.tone">
              <div class="stat-icon-wrap">
                <mat-icon class="stat-icon">{{ s.icon }}</mat-icon>
              </div>
              <div class="stat-body">
                <p class="stat-label">{{ s.labelKey | t }}</p>
                <p class="stat-value">{{ s.value }}</p>
              </div>
            </div>
          }
        </section>
      }

      <!-- Placeholder content sections — fill in later with real charts -->
      <div class="grid-2col">
        <div class="card">
          <div class="card-header">
            <p class="card-title">{{ 'nav.members' | t }}</p>
            <a routerLink="/members" class="card-link">
              <span>{{ 'common.view_all' | t }}</span>
              <mat-icon class="rtl-flip">arrow_forward</mat-icon>
            </a>
          </div>
          <div class="card-body card-empty">
            <mat-icon>people_outline</mat-icon>
            <p>{{ 'dashboard.placeholder.members' | t }}</p>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <p class="card-title">{{ 'nav.invoices' | t }}</p>
            <a routerLink="/invoices" class="card-link">
              <span>{{ 'common.view_all' | t }}</span>
              <mat-icon class="rtl-flip">arrow_forward</mat-icon>
            </a>
          </div>
          <div class="card-body card-empty">
            <mat-icon>receipt_long</mat-icon>
            <p>{{ 'dashboard.placeholder.invoices' | t }}</p>
          </div>
        </div>
      </div>

    </div>
  `,
  styles: [`
    .page { padding: 24px 32px; max-width: 1400px; margin: 0 auto; }

    .page-header {
      display: flex; justify-content: space-between; align-items: end;
      margin-bottom: 24px;
    }
    .page-title {
      font-size: 26px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .page-sub {
      font-size: 14px; color: var(--text-muted); margin: 4px 0 0;
    }

    /* Alert banner */
    .alert-banner {
      display: flex; align-items: center; gap: 14px;
      padding: 14px 18px;
      border-radius: var(--radius-lg);
      background: color-mix(in srgb, var(--warning) 10%, transparent);
      border: 1px solid color-mix(in srgb, var(--warning) 30%, transparent);
      color: var(--text);
      text-decoration: none;
      margin-bottom: 24px;
      transition: background 0.15s;
    }
    .alert-banner:hover {
      background: color-mix(in srgb, var(--warning) 18%, transparent);
    }
    .alert-icon { color: var(--warning); font-size: 24px; height: 24px; width: 24px; }
    .alert-text { flex: 1; }
    .alert-title { font-size: 14px; font-weight: 600; margin: 0 0 2px; }
    .alert-sub   { font-size: 13px; color: var(--text-muted); margin: 0; }
    .alert-chevron { color: var(--text-muted); }

    /* Loading */
    .loading-block { display: flex; justify-content: center; padding: 60px 0; }

    /* Stat grid */
    .stat-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .stat-card {
      display: flex; align-items: center; gap: 16px;
      padding: 20px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      transition: all 0.2s;
    }
    .stat-card:hover {
      box-shadow: var(--shadow-sm);
      border-color: var(--border-strong);
    }
    .stat-icon-wrap {
      width: 44px; height: 44px;
      border-radius: 10px;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    .stat-card[data-tone="success"] .stat-icon-wrap {
      background: color-mix(in srgb, var(--success) 12%, transparent);
      color: var(--success);
    }
    .stat-card[data-tone="warning"] .stat-icon-wrap {
      background: color-mix(in srgb, var(--warning) 12%, transparent);
      color: var(--warning);
    }
    .stat-card[data-tone="danger"] .stat-icon-wrap {
      background: color-mix(in srgb, var(--danger) 12%, transparent);
      color: var(--danger);
    }
    .stat-icon { font-size: 22px; height: 22px; width: 22px; }
    .stat-body { min-width: 0; }
    .stat-label {
      font-size: 13px; color: var(--text-muted); margin: 0 0 4px;
      font-weight: 500;
    }
    .stat-value {
      font-size: 28px; font-weight: 700; color: var(--text); margin: 0;
      letter-spacing: -0.02em;
    }

    /* Two-col grid */
    .grid-2col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    @media (max-width: 900px) {
      .grid-2col { grid-template-columns: 1fr; }
    }
    .card-link {
      display: flex; align-items: center; gap: 4px;
      font-size: 13px; font-weight: 500;
      color: var(--accent-text);
      text-decoration: none;
    }
    .card-link mat-icon { font-size: 16px; height: 16px; width: 16px; }
    .card-empty {
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      padding: 60px 0;
      color: var(--text-faint);
    }
    .card-empty mat-icon { font-size: 36px; height: 36px; width: 36px; opacity: 0.5; }
    .card-empty p { margin: 0; font-size: 13px; }
  `],
})
export class DashboardComponent implements OnInit {
  private memberApi = inject(MemberApi);
  private notifApi = inject(NotificationApi);
  private auth = inject(AuthService);
  i18n = inject(I18nService);

  raw = signal<MemberStats | null>(null);
  expiringCount = signal(0);
  loading = signal(true);

  firstName = computed(() => this.auth.user()?.firstName ?? '');

  today = computed(() => {
    const lang = this.i18n.lang();
    return new Date().toLocaleDateString(lang, {
      weekday: 'long', month: 'long', day: 'numeric',
    });
  });

  stats = computed<StatCard[]>(() => {
    const s = this.raw();
    if (!s) return [];
    return [
      { labelKey: 'dashboard.stat.members_active',    value: s.active,    icon: 'check_circle',  tone: 'success' },
      { labelKey: 'dashboard.stat.members_total',     value: s.total,     icon: 'group',         tone: 'default' },
      { labelKey: 'dashboard.stat.members_inactive',  value: s.inactive,  icon: 'pause_circle',  tone: 'warning' },
      { labelKey: 'dashboard.stat.members_suspended', value: s.suspended, icon: 'block',         tone: 'danger' },
    ];
  });

  ngOnInit(): void {
    this.memberApi.stats().subscribe({
      next: s => { this.raw.set(s); this.loading.set(false); },
      error: () => { this.loading.set(false); this.raw.set({ active: 0, inactive: 0, suspended: 0, total: 0 }); },
    });
    this.notifApi.list({ kind: 'SUBSCRIPTION_EXPIRING', size: 50 }).subscribe({
      next: p => {
        const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const recent = p.content.filter(n => new Date(n.createdAt).getTime() > cutoff);
        this.expiringCount.set(recent.length);
      },
      error: () => {},
    });
  }
}
