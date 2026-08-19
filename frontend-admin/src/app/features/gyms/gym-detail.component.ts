import { Component, OnInit, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AdminGymApi, Gym } from '@core/services/admin.api';
import { ConfirmService } from '../../shared/dialogs/confirm.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'app-gym-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    @if (loading()) {
      <div class="flex justify-center py-32"><mat-spinner diameter="40"></mat-spinner></div>
    } @else if (gym(); as g) {
      <div class="p-8 max-w-[1100px]">

        <a routerLink="/gyms" class="inline-flex items-center gap-2 font-mono text-xs text-[var(--text-faint)] hover:text-[var(--warning)] mb-5 tracking-widest">
          <mat-icon class="text-base">arrow_back</mat-icon>
          <span>BACK_TO_REGISTRY</span>
        </a>

        <!-- Header card -->
        <div class="card mb-1">
          <div class="card-title">
            <span class="dot" [ngClass]="dotClass(g.status)"></span>
            <span>tenant/{{ g.slug }}</span>
            <span class="ml-auto text-[var(--text-faint)]">ID: {{ g.id }}</span>
          </div>
          <div class="p-6 flex items-start justify-between">
            <div class="flex items-start gap-5">
              <div class="w-16 h-16 bg-[var(--color-bg-3)] border border-[var(--border)] flex items-center justify-center font-mono text-2xl text-[var(--warning)]">
                {{ initials(g.name) }}
              </div>
              <div>
                <h1 class="font-semibold tracking-tight text-3xl font-bold mb-1">{{ g.name }}</h1>
                <div class="flex flex-wrap gap-4 text-xs font-mono text-[var(--text-muted)]">
                  <span class="flex items-center gap-1.5">
                    <mat-icon class="text-base">place</mat-icon>
                    {{ g.city || '—' }}{{ g.country ? ', ' + g.country : '' }}
                  </span>
                  <span class="flex items-center gap-1.5">
                    <mat-icon class="text-base">payments</mat-icon>
                    {{ g.currency || '—' }}
                  </span>
                  <span class="flex items-center gap-1.5">
                    <mat-icon class="text-base">schedule</mat-icon>
                    {{ g.timezone || '—' }}
                  </span>
                </div>
                <div class="flex items-center gap-3 mt-3">
                  <span class="badge" [ngClass]="badgeClass(g.status)">{{ g.status }}</span>
                  <span class="font-mono text-xs text-[var(--text-faint)]">PLAN: {{ g.platformPlan || '—' }}</span>
                </div>
              </div>
            </div>

            <div class="flex flex-col gap-2">
              @if (g.status !== 'SUSPENDED') {
                <button class="btn" (click)="suspend()">
                  <mat-icon class="text-base">pause_circle</mat-icon>
                  <span>{{ 'common.suspend' | t }}</span>
                </button>
              } @else {
                <button class="btn btn-primary" (click)="activate()">
                  <mat-icon class="text-base">play_circle</mat-icon>
                  <span>{{ 'common.reactivate' | t }}</span>
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Operations cards grid -->
        <div class="grid lg:grid-cols-2 gap-1">

          <div class="card">
            <div class="card-title">
              <span class="dot dot-green"></span>
              <span>billing_relationship</span>
            </div>
            <div class="p-5 space-y-2 font-mono text-sm">
              <div class="flex justify-between">
                <span class="text-[var(--text-faint)]">PLATFORM_PLAN</span>
                <span>{{ g.platformPlan || '—' }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-[var(--text-faint)]">CURRENCY</span>
                <span>{{ g.currency || '—' }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-[var(--text-faint)]">STATUS</span>
                <span class="badge" [ngClass]="badgeClass(g.status)">{{ g.status }}</span>
              </div>
              <div class="text-xs text-[var(--text-faint)] pt-2 border-t border-[var(--border)]">
                Stripe customer details + invoice history will appear here once wired.
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-title">
              <span class="dot dot-amber"></span>
              <span>tenant_metrics</span>
            </div>
            <div class="p-5 font-mono text-xs text-[var(--text-faint)] text-center py-12">
              Per-tenant usage metrics<br>
              <span class="text-[var(--text-muted)]">(members, MRR, check-ins)</span><br>
              coming soon.
            </div>
          </div>

          <div class="card">
            <div class="card-title">
              <span class="dot dot-green"></span>
              <span>access_log</span>
            </div>
            <div class="p-5 font-mono text-xs text-[var(--text-faint)] text-center py-12">
              Recent staff/owner logins<br>
              and admin audit events.
            </div>
          </div>

          <div class="card">
            <div class="card-title">
              <span class="dot dot-red"></span>
              <span>danger_zone</span>
            </div>
            <div class="p-5 space-y-3">
              <p class="font-mono text-xs text-[var(--text-faint)]">
                Destructive operations on this tenant.
              </p>
              <button class="btn w-full justify-between" disabled>
                <span>Export tenant data (GDPR)</span>
                <mat-icon class="text-base">download</mat-icon>
              </button>
              <button class="btn w-full justify-between text-[var(--danger)] border-[var(--danger)]" disabled>
                <span>{{ 'admin.delete_tenant' | t }}</span>
                <mat-icon class="text-base">delete_forever</mat-icon>
              </button>
            </div>
          </div>

        </div>
      </div>
    }
  `,
})
export class GymDetailComponent implements OnInit {
  id = input.required<string>();

  private api = inject(AdminGymApi);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmService);

  gym = signal<Gym | null>(null);
  loading = signal(true);

  ngOnInit(): void {
    this.api.get(this.id()).subscribe({
      next: g => { this.gym.set(g); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  suspend(): void {
    void this.runSuspend();
  }

  private async runSuspend(): Promise<void> {
    const g = this.gym();
    if (!g) return;
    const ok = await this.confirm.warn({
      title: 'Suspend this tenant?',
      itemName: g.name,
      message: 'Staff will be locked out and members will see a "subscription suspended" page until you reactivate.',
      confirmLabel: 'Suspend tenant',
    });
    if (!ok) return;
    this.api.suspend(this.id()).subscribe(updated => {
      this.gym.set(updated);
      this.snack.open('Tenant suspended.', 'OK', { duration: 2500 });
    });
  }

  activate(): void {
    void this.runActivate();
  }

  private async runActivate(): Promise<void> {
    const g = this.gym();
    if (!g) return;
    const ok = await this.confirm.info({
      title: 'Reactivate this tenant?',
      itemName: g.name,
      message: 'Staff regain access immediately. Members can use the portal again.',
      confirmLabel: 'Reactivate',
    });
    if (!ok) return;
    this.api.activate(this.id()).subscribe(updated => {
      this.gym.set(updated);
      this.snack.open('Tenant reactivated.', 'OK', { duration: 2500 });
    });
  }

  initials(name: string): string {
    return name.split(' ').slice(0, 2).map(s => s[0]).join('').toUpperCase();
  }

  badgeClass(s: string): string {
    return {
      ACTIVE: 'badge-active',
      TRIAL: 'badge-trial',
      PAST_DUE: 'badge-past-due',
      SUSPENDED: 'badge-suspended',
      CANCELLED: 'badge-cancelled',
    }[s] ?? 'badge-cancelled';
  }

  dotClass(s: string): string {
    return {
      ACTIVE: 'dot-green',
      TRIAL: 'dot-amber',
      PAST_DUE: 'dot-red',
      SUSPENDED: 'dot-red',
      CANCELLED: '',
    }[s] ?? '';
  }
}
