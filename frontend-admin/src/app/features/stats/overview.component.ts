import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AdminGymApi, AdminStatsApi, Gym, PlatformStats } from '@core/services/admin.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Page } from '@core/models/models';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="p-8">

      <!-- Header -->
      <header class="mb-8 flex items-end justify-between">
        <div>
          <p class="font-mono text-xs text-[var(--text-faint)] tracking-widest mb-1">// PLATFORM_OVERVIEW</p>
          <h1 class="font-semibold tracking-tight text-3xl font-bold tracking-tight text-[var(--text)]">
            Mission Control.
          </h1>
          <p class="font-mono text-sm text-[var(--text-muted)] mt-1">
            Real-time view across all <span class="text-[var(--warning)]">{{ stats()?.totalGyms ?? 0 }}</span> tenants.
          </p>
        </div>
        <div class="font-mono text-xs text-[var(--text-faint)] text-right">
          <div>LAST_REFRESH</div>
          <div class="text-[var(--text-muted)]">{{ refreshedAt() }}</div>
        </div>
      </header>

      @if (loading()) {
        <div class="flex justify-center py-32"><mat-spinner diameter="40" color="accent"></mat-spinner></div>
      } @else {

        <!-- KPI grid -->
        <section class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div class="card p-5">
            <div class="flex items-center justify-between mb-3">
              <span class="font-mono text-[10px] tracking-widest text-[var(--text-faint)]">TENANTS</span>
              <mat-icon class="text-base text-[var(--text-faint)]">business</mat-icon>
            </div>
            <div class="font-mono text-4xl text-[var(--text)]">{{ stats()?.totalGyms ?? 0 }}</div>
            <div class="font-mono text-[10px] text-[var(--success)] mt-2 flex items-center gap-1">
              <span class="dot dot-green"></span>
              <span>ACTIVE NETWORK</span>
            </div>
          </div>

          <div class="card p-5">
            <div class="flex items-center justify-between mb-3">
              <span class="font-mono text-[10px] tracking-widest text-[var(--text-faint)]">USERS</span>
              <mat-icon class="text-base text-[var(--text-faint)]">groups</mat-icon>
            </div>
            <div class="font-mono text-4xl text-[var(--text)]">{{ stats()?.totalUsers ?? 0 }}</div>
            <div class="font-mono text-[10px] text-[var(--text-muted)] mt-2">ACROSS ALL TENANTS</div>
          </div>

          <div class="card p-5">
            <div class="flex items-center justify-between mb-3">
              <span class="font-mono text-[10px] tracking-widest text-[var(--text-faint)]">ACTIVE SUBS</span>
              <mat-icon class="text-base text-[var(--text-faint)]">card_membership</mat-icon>
            </div>
            <div class="font-mono text-4xl text-[var(--warning)]">{{ stats()?.activeSubscriptions ?? 0 }}</div>
            <div class="font-mono text-[10px] text-[var(--text-muted)] mt-2">PAYING MEMBERS</div>
          </div>

          <div class="card p-5">
            <div class="flex items-center justify-between mb-3">
              <span class="font-mono text-[10px] tracking-widest text-[var(--text-faint)]">REV / 30D</span>
              <mat-icon class="text-base text-[var(--text-faint)]">trending_up</mat-icon>
            </div>
            <div class="font-mono text-4xl text-[var(--success)]">
              {{ formatRevenue(stats()?.revenueLast30Days ?? 0) }}
            </div>
            <div class="font-mono text-[10px] text-[var(--text-muted)] mt-2">GROSS PAYMENTS</div>
          </div>
        </section>

        <!-- Two-column: tenant breakdown + recent gyms -->
        <section class="grid lg:grid-cols-3 gap-4">

          <!-- Tenant status breakdown -->
          <div class="card">
            <div class="card-title">
              <span class="dot dot-green"></span>
              <span>tenant_status</span>
            </div>
            <div class="p-5 space-y-3">
              @for (s of statusBreakdown(); track s.label) {
                <div class="space-y-1">
                  <div class="flex items-center justify-between font-mono text-xs">
                    <span class="flex items-center gap-2">
                      <span class="dot" [ngClass]="s.dot"></span>
                      <span class="text-[var(--text-muted)]">{{ s.label }}</span>
                    </span>
                    <span class="text-[var(--text)]">{{ s.count }}</span>
                  </div>
                  <div class="h-1 bg-[var(--bg)] relative overflow-hidden">
                    <div class="absolute inset-y-0 left-0" [style.width.%]="s.pct" [style.background-color]="s.color"></div>
                  </div>
                </div>
              }
              @if (statusBreakdown().length === 0) {
                <p class="font-mono text-xs text-[var(--text-faint)] text-center py-6">NO TENANTS YET</p>
              }
            </div>
          </div>

          <!-- Recent gyms -->
          <div class="card lg:col-span-2">
            <div class="card-title">
              <span class="dot dot-amber"></span>
              <span>recent_tenants</span>
              <a routerLink="/gyms" class="ml-auto text-[var(--warning)] hover:underline">VIEW ALL →</a>
            </div>
            @if (recent().length === 0) {
              <p class="font-mono text-xs text-[var(--text-faint)] text-center py-12">NO TENANTS YET</p>
            } @else {
              <table class="tbl">
                <thead>
                  <tr><th>{{ "common.name" | t }}</th><th>{{ 'admin.col.slug' | t }}</th><th>{{ 'admin.col.location' | t }}</th><th>{{ 'admin.col.plan' | t }}</th><th>{{ "common.status" | t }}</th></tr>
                </thead>
                <tbody>
                  @for (g of recent(); track g.id) {
                    <tr [routerLink]="['/gyms', g.id]" class="cursor-pointer">
                      <td class="font-medium">{{ g.name }}</td>
                      <td class="font-mono text-xs text-[var(--text-faint)]">{{ g.slug }}</td>
                      <td class="text-[var(--text-muted)] text-xs">{{ g.city || '—' }}{{ g.country ? ', ' + g.country : '' }}</td>
                      <td class="font-mono text-xs text-[var(--text-muted)]">{{ g.platformPlan || '—' }}</td>
                      <td><span class="badge" [ngClass]="badgeClass(g.status)">{{ g.status }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>

        </section>
      }
    </div>
  `,
})
export class OverviewComponent implements OnInit {
  private statsApi = inject(AdminStatsApi);
  private gymApi = inject(AdminGymApi);

  stats = signal<PlatformStats | null>(null);
  recent = signal<Gym[]>([]);
  loading = signal(true);
  refreshedAt = signal('');

  ngOnInit(): void {
    Promise.all([
      this.statsApi.overview().toPromise().then(s => s && this.stats.set(s)),
      this.gymApi.list({ size: 5 }).toPromise().then((p?: Page<Gym>) => p && this.recent.set(p.content)),
    ]).finally(() => {
      this.loading.set(false);
      this.refreshedAt.set(new Date().toISOString().slice(11, 19) + ' UTC');
    });
  }

  formatRevenue(n: number): string {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
    return n.toFixed(0);
  }

  statusBreakdown = () => {
    const all = this.recent();
    const total = all.length || 1;
    const byStatus = new Map<string, number>();
    all.forEach(g => byStatus.set(g.status, (byStatus.get(g.status) ?? 0) + 1));

    const map: Record<string, { dot: string; color: string }> = {
      ACTIVE: { dot: 'dot-green', color: 'var(--success)' },
      TRIAL: { dot: 'dot-amber', color: 'var(--warning)' },
      PAST_DUE: { dot: 'dot-red', color: 'var(--danger)' },
      SUSPENDED: { dot: 'dot-red', color: 'var(--danger)' },
      CANCELLED: { dot: '', color: 'var(--text-faint)' },
    };

    return Array.from(byStatus.entries()).map(([label, count]) => ({
      label,
      count,
      pct: (count / total) * 100,
      dot: map[label]?.dot ?? '',
      color: map[label]?.color ?? 'var(--text-faint)',
    }));
  };

  badgeClass(status: string): string {
    return {
      ACTIVE: 'badge-active',
      TRIAL: 'badge-trial',
      PAST_DUE: 'badge-past-due',
      SUSPENDED: 'badge-suspended',
      CANCELLED: 'badge-cancelled',
    }[status] ?? 'badge-cancelled';
  }
}
