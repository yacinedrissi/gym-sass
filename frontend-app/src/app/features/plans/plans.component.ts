import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PlanApi, PlanWithStats } from '@core/services/plan.api';
import { AuthService } from '@core/auth/auth.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { I18nService } from '@core/i18n/i18n.service';
import { PlanDialog } from './plan.dialog';
import { ConfirmService } from '../../shared/dialogs/confirm.service';

/**
 * Membership plans grid. Owners see Create/Edit/Activate/Delete actions.
 * Staff see read-only cards. Active plans rendered first, then inactive
 * grouped at the end with a clear visual distinction.
 */
@Component({
  selector: 'app-plans',
  standalone: true,
  imports: [
    CommonModule, MatIconModule, MatProgressSpinnerModule,
    MatMenuModule, MatDialogModule, TranslatePipe,
  ],
  template: `
    <div class="page">

      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'plans.title' | t }}</h1>
          <p class="page-sub">{{ 'plans.sub' | t }}</p>
        </div>
        @if (canEdit()) {
          <button class="btn btn-primary" (click)="openCreate()">
            <mat-icon>add</mat-icon>
            <span>{{ 'plans.new' | t }}</span>
          </button>
        }
      </header>

      @if (loading()) {
        <div class="loading"><mat-spinner diameter="36"></mat-spinner></div>
      } @else if (plans().length === 0) {
        <div class="empty card">
          <mat-icon class="empty-icon">card_membership</mat-icon>
          <h2 class="empty-title">{{ 'plans.empty.title' | t }}</h2>
          <p class="empty-body">{{ 'plans.empty.body' | t }}</p>
          @if (canEdit()) {
            <button class="btn btn-primary" (click)="openCreate()">
              <mat-icon>add</mat-icon>
              <span>{{ 'plans.empty.create' | t }}</span>
            </button>
          }
        </div>
      } @else {
        <div class="plan-grid">
          @for (p of activePlans(); track p.id) {
            <article class="plan-card" [class.plan-popular]="p.activeSubscriptions > 0">
              @if (p.activeSubscriptions > 0) {
                <span class="plan-badge">{{ 'plans.active_subscribers' | t:{count: p.activeSubscriptions} }}</span>
              }

              <header class="plan-card-head">
                <h3 class="plan-card-name">{{ p.name }}</h3>
                @if (canEdit()) {
                  <button class="btn btn-ghost btn-icon-sm"
                          [matMenuTriggerFor]="menu"
                          [matMenuTriggerData]="{ p: p }"
                          [attr.aria-label]="'plans.actions.aria' | t">
                    <mat-icon>more_horiz</mat-icon>
                  </button>
                }
              </header>

              <div class="plan-price">
                <span class="plan-price-amount">{{ p.price }}</span>
                <span class="plan-price-currency">{{ p.currency }}</span>
              </div>
              <p class="plan-period">{{ 'plans.every_period' | t:{count: p.intervalCount, unit: intervalLabel(p)} }}</p>

              @if (p.description) {
                <p class="plan-description">{{ p.description }}</p>
              }

              <ul class="plan-features">
                <li>
                  <mat-icon>check</mat-icon>
                  <span>{{ 'plans.full_access' | t:{count: p.intervalCount, unit: intervalLabel(p)} }}</span>
                </li>
                @if (p.trialDays > 0) {
                  <li>
                    <mat-icon>check</mat-icon>
                    <span>{{ 'plans.trial_days' | t:{days: p.trialDays} }}</span>
                  </li>
                }
                @if (p.stripePriceId) {
                  <li class="plan-stripe">
                    <mat-icon>verified</mat-icon>
                    <span>{{ 'plans.online_ready' | t }}</span>
                  </li>
                }
              </ul>
            </article>
          }

          @if (inactivePlans().length > 0) {
            <div class="inactive-divider">
              <span>{{ 'plans.inactive_label' | t }}</span>
            </div>
            @for (p of inactivePlans(); track p.id) {
              <article class="plan-card plan-card-inactive">
                <header class="plan-card-head">
                  <h3 class="plan-card-name">{{ p.name }}</h3>
                  @if (canEdit()) {
                    <button class="btn btn-ghost btn-icon-sm"
                            [matMenuTriggerFor]="menu"
                            [matMenuTriggerData]="{ p: p }"
                            [attr.aria-label]="'plans.actions.aria' | t">
                      <mat-icon>more_horiz</mat-icon>
                    </button>
                  }
                </header>
                <div class="plan-price">
                  <span class="plan-price-amount">{{ p.price }}</span>
                  <span class="plan-price-currency">{{ p.currency }}</span>
                </div>
                <p class="plan-period">{{ 'plans.every_period' | t:{count: p.intervalCount, unit: intervalLabel(p)} }}</p>
                <p class="plan-inactive-tag">{{ 'plans.inactive_tag' | t }}</p>
              </article>
            }
          }
        </div>
      }

      <!-- Action menu — same shape for both active and inactive -->
      <mat-menu #menu="matMenu" xPosition="before">
        <ng-template matMenuContent let-p="p">
          <button mat-menu-item (click)="openEdit(p)">
            <mat-icon>edit</mat-icon><span>{{ 'common.edit' | t }}</span>
          </button>
          @if (p.active) {
            <button mat-menu-item (click)="deactivate(p)">
              <mat-icon>visibility_off</mat-icon><span>{{ 'common.deactivate' | t }}</span>
            </button>
          } @else {
            <button mat-menu-item (click)="activate(p)">
              <mat-icon>visibility</mat-icon><span>{{ 'common.reactivate' | t }}</span>
            </button>
          }
          <button mat-menu-item (click)="confirmDelete(p)" class="!text-[var(--danger)]">
            <mat-icon class="!text-[var(--danger)]">delete_outline</mat-icon>
            <span>{{ 'common.delete' | t }}</span>
          </button>
        </ng-template>
      </mat-menu>
    </div>
  `,
  styles: [`
    .page { padding: 24px 32px; max-width: 1400px; margin: 0 auto; }
    @media (max-width: 640px) { .page { padding: 16px; } }

    .page-header {
      display: flex; align-items: flex-end; justify-content: space-between;
      gap: 16px; margin-bottom: 28px;
    }
    .page-title {
      font-size: 26px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .page-sub { font-size: 14px; color: var(--text-muted); margin: 4px 0 0; }

    .loading { display: flex; justify-content: center; padding: 60px 0; }

    /* Empty state */
    .empty { padding: 56px 24px; text-align: center; max-width: 480px; margin: 0 auto; }
    .empty-icon {
      font-size: 48px; height: 48px; width: 48px;
      color: var(--text-faint);
      margin-bottom: 12px;
    }
    .empty-title { font-size: 18px; font-weight: 600; color: var(--text);
                   margin: 0 0 6px; }
    .empty-body { font-size: 14px; color: var(--text-muted); margin: 0 0 24px;
                  line-height: 1.5; }

    /* Cards grid */
    .plan-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 18px;
    }

    .plan-card {
      position: relative;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      padding: 24px;
      display: flex; flex-direction: column;
      gap: 14px;
      transition: all 0.15s;
    }
    .plan-card:hover { border-color: var(--border-strong); transform: translateY(-2px); box-shadow: var(--shadow); }
    .plan-popular {
      border-color: color-mix(in srgb, var(--accent) 35%, transparent);
    }
    .plan-card-inactive {
      opacity: 0.65;
      background: var(--bg-subtle);
    }
    .plan-card-inactive:hover { opacity: 0.85; }

    .plan-badge {
      position: absolute;
      top: 12px;
      inset-inline-end: 12px;
      background: var(--accent-soft);
      color: var(--accent-text);
      font-size: 11px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
    }

    .plan-card-head {
      display: flex; align-items: flex-start; justify-content: space-between;
      gap: 8px;
    }
    .plan-card-name {
      font-size: 16px; font-weight: 700; color: var(--text);
      margin: 0; line-height: 1.3;
      letter-spacing: -0.01em;
    }
    .btn-icon-sm {
      width: 28px; height: 28px;
      padding: 0;
    }
    .btn-icon-sm mat-icon { font-size: 18px; height: 18px; width: 18px; }

    .plan-price {
      display: inline-flex; align-items: baseline; gap: 4px;
    }
    .plan-price-amount {
      font-size: 32px; font-weight: 700; color: var(--text);
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
    .plan-price-currency {
      font-size: 14px; color: var(--text-muted); font-weight: 500;
    }
    .plan-period {
      font-size: 13px; color: var(--text-muted);
      margin: -10px 0 0;
    }

    .plan-description {
      font-size: 13px; color: var(--text-muted);
      margin: 0;
      line-height: 1.45;
    }

    .plan-features {
      list-style: none; margin: 0; padding: 12px 0 0;
      border-top: 1px solid var(--border);
      display: flex; flex-direction: column; gap: 6px;
    }
    .plan-features li {
      display: flex; align-items: center; gap: 8px;
      font-size: 13px; color: var(--text);
    }
    .plan-features mat-icon {
      font-size: 16px; height: 16px; width: 16px;
      color: var(--accent);
    }
    .plan-stripe mat-icon { color: var(--info); }

    .plan-inactive-tag {
      font-size: 11px;
      color: var(--text-faint);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 0;
    }

    .inactive-divider {
      grid-column: 1 / -1;
      display: flex; align-items: center; gap: 12px;
      margin-top: 16px;
      font-size: 12px; font-weight: 500;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .inactive-divider::before,
    .inactive-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--border);
    }
  `],
})
export class PlansComponent implements OnInit {
  private api = inject(PlanApi);
  private auth = inject(AuthService);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmService);
  private i18n = inject(I18nService);

  loading = signal(true);
  plans = signal<PlanWithStats[]>([]);

  // Split into active vs inactive for the visual section break
  activePlans = signal<PlanWithStats[]>([]);
  inactivePlans = signal<PlanWithStats[]>([]);

  ngOnInit(): void { this.load(); }

  canEdit(): boolean { return this.auth.hasRole('GYM_OWNER'); }

  load(): void {
    this.loading.set(true);
    this.api.list(false).subscribe({
      next: ps => {
        this.plans.set(ps);
        this.activePlans.set(ps.filter(p => p.active));
        this.inactivePlans.set(ps.filter(p => !p.active));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  intervalLabel(p: PlanWithStats): string {
    // Translatable unit names (singular/plural handled by 's' suffix in EN
    // but FR/AR have different rules — translate via dialog.unit.* keys).
    const u = (p.billingInterval ?? 'MONTH').toLowerCase();
    const key = `plans.dialog.unit.${u}`;
    return this.i18n.t(key);
  }

  openCreate(): void {
    const ref = this.dialog.open(PlanDialog, {
      width: '640px', maxWidth: '95vw',
      data: { plan: null, defaultCurrency: this.plans()[0]?.currency ?? 'MAD' },
      autoFocus: 'first-tabbable',
    });
    ref.afterClosed().subscribe(saved => { if (saved) this.load(); });
  }

  openEdit(p: PlanWithStats): void {
    const ref = this.dialog.open(PlanDialog, {
      width: '640px', maxWidth: '95vw',
      data: { plan: p, defaultCurrency: p.currency },
      autoFocus: 'first-tabbable',
    });
    ref.afterClosed().subscribe(saved => { if (saved) this.load(); });
  }

  async deactivate(p: PlanWithStats): Promise<void> {
    const ok = await this.confirm.warn({
      title: this.i18n.t('plans.confirm.deactivate.title'),
      itemName: p.name,
      message: this.i18n.t('plans.confirm.deactivate.body'),
      confirmLabel: this.i18n.t('common.deactivate'),
      cancelLabel: this.i18n.t('common.cancel'),
    });
    if (!ok) return;
    this.api.deactivate(p.id).subscribe(() => {
      this.snack.open(this.i18n.t('plans.snackbar.deactivated'),
                      this.i18n.t('common.ok'), { duration: 2000 });
      this.load();
    });
  }

  async activate(p: PlanWithStats): Promise<void> {
    const ok = await this.confirm.info({
      title: this.i18n.t('plans.confirm.activate.title'),
      itemName: p.name,
      message: this.i18n.t('plans.confirm.activate.body'),
      confirmLabel: this.i18n.t('common.reactivate'),
      cancelLabel: this.i18n.t('common.cancel'),
    });
    if (!ok) return;
    this.api.activate(p.id).subscribe(() => {
      this.snack.open(this.i18n.t('plans.snackbar.reactivated'),
                      this.i18n.t('common.ok'), { duration: 2000 });
      this.load();
    });
  }

  async confirmDelete(p: PlanWithStats): Promise<void> {
    if (p.activeSubscriptions > 0) {
      // Backend would reject this anyway, but a clearer message client-side
      // is friendlier — and saves a round-trip.
      await this.confirm.info({
        title: this.i18n.t('plans.confirm.cant_delete.title'),
        itemName: p.name,
        message: this.i18n.t('plans.confirm.cant_delete.body', { count: p.activeSubscriptions }),
        confirmLabel: this.i18n.t('common.ok'),
        cancelLabel: this.i18n.t('common.close'),
      });
      return;
    }
    const ok = await this.confirm.danger({
      title: this.i18n.t('plans.confirm.delete.title'),
      itemName: p.name,
      message: this.i18n.t('plans.confirm.delete.body'),
      confirmLabel: this.i18n.t('plans.confirm.delete.btn'),
      cancelLabel: this.i18n.t('common.cancel'),
    });
    if (!ok) return;
    this.api.delete(p.id).subscribe({
      next: () => {
        this.snack.open(this.i18n.t('plans.snackbar.deleted'),
                        this.i18n.t('common.ok'), { duration: 2000 });
        this.load();
      },
      error: err => {
        this.snack.open(
          err?.error?.detail || err?.error?.message || this.i18n.t('plans.snackbar.delete_failed'),
          this.i18n.t('common.ok'), { duration: 4000 },
        );
      },
    });
  }
}
