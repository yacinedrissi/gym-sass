import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { TrainingApi, TrainerEarnings } from '@core/services/training.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';

type Preset = 'this_month' | 'last_month' | 'last_30' | 'last_90' | 'custom';

@Component({
  selector: 'app-trainer-earnings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink,
            MatIconModule, MatProgressSpinnerModule,
            MatFormFieldModule, MatInputModule,
            MatDatepickerModule, MatNativeDateModule, MatSelectModule,
            TranslatePipe],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <a routerLink="/training/trainers" class="back-link">
            <mat-icon class="rtl-flip">arrow_back</mat-icon>
            <span>{{ 'training.trainers' | t }}</span>
          </a>
          <h1 class="page-title">{{ 'training.earnings' | t }}</h1>
          <p class="page-sub">{{ 'training.earnings_sub' | t }}</p>
        </div>
      </header>

      <!-- Date range filter -->
      <div class="card filter-bar">
        <mat-form-field appearance="outline" class="filter-period">
          <mat-label>{{ 'training.period' | t }}</mat-label>
          <mat-select [(ngModel)]="preset" (selectionChange)="applyPreset()">
            <mat-option value="this_month">{{ 'training.preset.this_month' | t }}</mat-option>
            <mat-option value="last_month">{{ 'training.preset.last_month' | t }}</mat-option>
            <mat-option value="last_30">{{ 'training.preset.last_30' | t }}</mat-option>
            <mat-option value="last_90">{{ 'training.preset.last_90' | t }}</mat-option>
            <mat-option value="custom">{{ 'training.preset.custom' | t }}</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'training.from' | t }}</mat-label>
          <input matInput [matDatepicker]="dpFrom" [(ngModel)]="from" (ngModelChange)="onCustomChange()">
          <mat-datepicker-toggle matIconSuffix [for]="dpFrom"></mat-datepicker-toggle>
          <mat-datepicker #dpFrom></mat-datepicker>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'training.to' | t }}</mat-label>
          <input matInput [matDatepicker]="dpTo" [(ngModel)]="to" (ngModelChange)="onCustomChange()">
          <mat-datepicker-toggle matIconSuffix [for]="dpTo"></mat-datepicker-toggle>
          <mat-datepicker #dpTo></mat-datepicker>
        </mat-form-field>
      </div>

      @if (loading()) {
        <div class="loading-block"><mat-spinner diameter="32"></mat-spinner></div>
      } @else {

        <!-- Totals strip -->
        <div class="totals-grid">
          <div class="card card-padded total-card">
            <p class="total-label">{{ 'training.total_revenue' | t }}</p>
            <p class="total-num">{{ totals().gross.toFixed(0) }} <span class="total-cur">{{ totals().currency }}</span></p>
          </div>
          <div class="card card-padded total-card">
            <p class="total-label">{{ 'training.total_payouts' | t }}</p>
            <p class="total-num accent">{{ totals().payout.toFixed(0) }} <span class="total-cur">{{ totals().currency }}</span></p>
          </div>
          <div class="card card-padded total-card">
            <p class="total-label">{{ 'training.gym_take' | t }}</p>
            <p class="total-num">{{ totals().gym.toFixed(0) }} <span class="total-cur">{{ totals().currency }}</span></p>
          </div>
          <div class="card card-padded total-card">
            <p class="total-label">{{ 'training.completed' | t }}</p>
            <p class="total-num">{{ totals().completed }}</p>
          </div>
        </div>

        @if (rows().length === 0) {
          <div class="card card-padded empty">
            <mat-icon>insights</mat-icon>
            <p>{{ 'training.no_earnings' | t }}</p>
          </div>
        } @else {

          <!-- Per-trainer breakdown -->
          <div class="card breakdown">
            <table class="data-table">
              <thead>
                <tr>
                  <th>{{ 'training.trainer' | t }}</th>
                  <th class="text-right">{{ 'training.completed' | t }}</th>
                  <th class="text-right">{{ 'training.no_show' | t }}</th>
                  <th class="text-right">{{ 'training.cancelled' | t }}</th>
                  <th class="text-right">{{ 'training.gross' | t }}</th>
                  <th class="text-right">{{ 'training.payout' | t }}</th>
                  <th class="text-right">{{ 'training.gym_take' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (r of rows(); track r.trainerId) {
                  <tr>
                    <td>
                      <a [routerLink]="['/training/trainers', r.trainerId]" class="trainer-link">
                        {{ r.trainerName }}
                      </a>
                    </td>
                    <td class="text-right num">{{ r.completedCount }}</td>
                    <td class="text-right num muted">{{ r.noShowCount }}</td>
                    <td class="text-right num muted">{{ r.cancelledCount }}</td>
                    <td class="text-right num">{{ r.grossRevenue.toFixed(0) }}</td>
                    <td class="text-right num accent">{{ r.trainerPayout.toFixed(0) }}</td>
                    <td class="text-right num bold">{{ r.gymRevenue.toFixed(0) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .page { padding: 24px 32px; max-width: 1400px; margin: 0 auto; }
    @media (max-width: 640px) { .page { padding: 16px; } }

    .back-link {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 13px; color: var(--text-muted);
      text-decoration: none;
      margin-bottom: 12px;
    }
    .back-link:hover { color: var(--text); }
    .back-link mat-icon { font-size: 16px; height: 16px; width: 16px; }

    .page-header { margin-bottom: 20px; }
    .page-title {
      font-size: 26px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .page-sub { font-size: 14px; color: var(--text-muted); margin: 4px 0 0; }

    .filter-bar {
      display: flex; gap: 12px; padding: 12px 16px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .filter-bar mat-form-field { min-width: 160px; flex: 1; }
    .filter-period { max-width: 220px; }

    .loading-block { display: flex; justify-content: center; padding: 60px 0; }

    .totals-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .total-card { padding: 18px 20px; }
    .total-label {
      font-size: 12px; color: var(--text-muted);
      text-transform: uppercase; letter-spacing: 0.05em;
      margin: 0 0 8px;
    }
    .total-num {
      font-size: 26px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .total-num.accent { color: var(--accent); }
    .total-cur { font-size: 14px; color: var(--text-muted); font-weight: 500; }

    .empty { text-align: center; padding: 48px 24px; color: var(--text-muted); }
    .empty mat-icon { font-size: 36px; height: 36px; width: 36px; opacity: 0.4; }

    .breakdown { overflow: hidden; }
    .breakdown .data-table { font-size: 14px; }
    .text-right { text-align: end; }
    .num { font-variant-numeric: tabular-nums; }
    .num.muted { color: var(--text-muted); }
    .num.accent { color: var(--accent); font-weight: 600; }
    .num.bold { font-weight: 700; }
    .trainer-link { color: var(--text); text-decoration: none; font-weight: 500; }
    .trainer-link:hover { color: var(--accent); }

    @media (max-width: 640px) {
      .breakdown { overflow-x: auto; }
    }
  `],
})
export class TrainerEarningsComponent implements OnInit {
  private api = inject(TrainingApi);

  loading = signal(true);
  rows = signal<TrainerEarnings[]>([]);

  preset: Preset = 'this_month';
  from: Date = this.firstOfMonth(new Date());
  to: Date = new Date();

  totals = computed(() => {
    const r = this.rows();
    return {
      gross: r.reduce((s, x) => s + x.grossRevenue, 0),
      payout: r.reduce((s, x) => s + x.trainerPayout, 0),
      gym: r.reduce((s, x) => s + x.gymRevenue, 0),
      completed: r.reduce((s, x) => s + x.completedCount, 0),
      currency: r[0]?.currency ?? 'MAD',
    };
  });

  ngOnInit(): void { this.applyPreset(); }

  applyPreset(): void {
    const now = new Date();
    if (this.preset === 'this_month') {
      this.from = this.firstOfMonth(now);
      this.to = now;
    } else if (this.preset === 'last_month') {
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      this.from = this.firstOfMonth(lm);
      this.to = this.lastOfMonth(lm);
    } else if (this.preset === 'last_30') {
      const f = new Date(now); f.setDate(now.getDate() - 30);
      this.from = f; this.to = now;
    } else if (this.preset === 'last_90') {
      const f = new Date(now); f.setDate(now.getDate() - 90);
      this.from = f; this.to = now;
    }
    if (this.preset !== 'custom') this.load();
  }

  onCustomChange(): void {
    this.preset = 'custom';
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.earnings(this.iso(this.from), this.iso(this.to)).subscribe({
      next: r => { this.rows.set(r); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  private iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  private firstOfMonth(d: Date): Date { return new Date(d.getFullYear(), d.getMonth(), 1); }
  private lastOfMonth(d: Date): Date { return new Date(d.getFullYear(), d.getMonth()+1, 0); }
}
