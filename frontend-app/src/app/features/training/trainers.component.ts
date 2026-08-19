import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TrainingApi, Trainer } from '@core/services/training.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'app-trainers',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'training.trainers' | t }}</h1>
          <p class="page-sub">{{ 'training.trainers_sub' | t }}</p>
        </div>
        <a routerLink="/training/earnings" class="btn">
          <mat-icon>payments</mat-icon>
          <span>{{ 'training.earnings' | t }}</span>
        </a>
      </header>

      @if (loading()) {
        <div class="loading-block"><mat-spinner diameter="32"></mat-spinner></div>
      } @else if (trainers().length === 0) {
        <div class="card card-padded empty">
          <mat-icon>person_off</mat-icon>
          <p>{{ 'training.empty' | t }}</p>
        </div>
      } @else {
        <div class="trainer-grid">
          @for (t of trainers(); track t.id) {
            <a [routerLink]="['/training/trainers', t.id]" class="trainer-card"
               [class.trainer-inactive]="!t.active">
              <div class="trainer-head">
                <div class="trainer-avatar">{{ initials(t) }}</div>
                <div class="trainer-name-block">
                  <p class="trainer-name">{{ t.firstName }} {{ t.lastName }}</p>
                  <p class="trainer-email">{{ t.email }}</p>
                </div>
                @if (!t.active) {
                  <span class="pill">{{ "status.inactive" | t }}</span>
                }
              </div>

              @if (t.specialties) {
                <div class="trainer-tags">
                  @for (s of (t.specialties.split(',')); track s) {
                    <span class="trainer-tag">{{ s.trim() }}</span>
                  }
                </div>
              }

              <div class="trainer-stats">
                <div class="trainer-stat">
                  <p class="trainer-stat-num">{{ t.activeMemberCount }}</p>
                  <p class="trainer-stat-label">{{ 'training.active_clients' | t }}</p>
                </div>
                <div class="trainer-stat">
                  <p class="trainer-stat-num">{{ t.upcomingSessionCount }}</p>
                  <p class="trainer-stat-label">{{ 'training.upcoming' | t }}</p>
                </div>
                <div class="trainer-stat">
                  <p class="trainer-stat-num">
                    {{ t.commissionType === 'PERCENTAGE' ? t.commissionValue + '%' : t.commissionValue }}
                  </p>
                  <p class="trainer-stat-label">{{ 'training.commission' | t }}</p>
                </div>
              </div>
            </a>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .page { padding: 24px 32px; max-width: 1400px; margin: 0 auto; }
    @media (max-width: 640px) { .page { padding: 16px; } }

    .page-header {
      display: flex; justify-content: space-between; align-items: end;
      margin-bottom: 24px;
      gap: 16px; flex-wrap: wrap;
    }
    .page-title {
      font-size: 26px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .page-sub { font-size: 14px; color: var(--text-muted); margin: 4px 0 0; }

    .loading-block { display: flex; justify-content: center; padding: 60px 0; }

    .empty { text-align: center; padding: 48px 24px; color: var(--text-muted); }
    .empty mat-icon { font-size: 36px; height: 36px; width: 36px; opacity: 0.4; }
    .empty p { margin: 12px 0 0; }

    /* Card grid */
    .trainer-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 16px;
    }

    .trainer-card {
      display: flex; flex-direction: column; gap: 16px;
      padding: 20px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      text-decoration: none;
      color: var(--text);
      transition: all 0.15s;
    }
    .trainer-card:hover {
      border-color: var(--accent);
      box-shadow: var(--shadow-sm);
    }
    .trainer-inactive { opacity: 0.6; }

    .trainer-head { display: flex; align-items: center; gap: 12px; }
    .trainer-avatar {
      width: 48px; height: 48px;
      border-radius: 50%;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
      font-weight: 600;
      flex-shrink: 0;
    }
    .trainer-name-block { flex: 1; min-width: 0; }
    .trainer-name {
      font-size: 15px; font-weight: 600; color: var(--text); margin: 0;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .trainer-email {
      font-size: 12px; color: var(--text-muted); margin: 2px 0 0;
      font-family: var(--font-mono);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    .trainer-tags {
      display: flex; flex-wrap: wrap; gap: 6px;
    }
    .trainer-tag {
      font-size: 11px; font-weight: 500;
      padding: 3px 10px;
      background: var(--bg-subtle);
      color: var(--text-muted);
      border-radius: 999px;
      text-transform: capitalize;
    }

    .trainer-stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
    }
    .trainer-stat { text-align: center; }
    .trainer-stat-num {
      font-size: 20px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.01em;
    }
    .trainer-stat-label {
      font-size: 11px; color: var(--text-muted);
      margin: 2px 0 0;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
  `],
})
export class TrainersComponent implements OnInit {
  private api = inject(TrainingApi);
  loading = signal(true);
  trainers = signal<Trainer[]>([]);

  ngOnInit(): void {
    this.api.listTrainers().subscribe({
      next: ts => { this.trainers.set(ts); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  initials(t: Trainer): string {
    return ((t.firstName?.[0] ?? '') + (t.lastName?.[0] ?? '')).toUpperCase() || 'T';
  }
}
