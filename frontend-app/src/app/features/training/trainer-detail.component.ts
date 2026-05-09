import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TrainingApi, Trainer, Assignment, PTSession, TrainerEarnings } from '@core/services/training.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { I18nService } from '@core/i18n/i18n.service';
import { BookSessionDialog } from './book-session.dialog';
import { ConfirmService } from '../../shared/dialogs/confirm.service';

@Component({
  selector: 'app-trainer-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule,
            MatTabsModule, MatDialogModule, TranslatePipe],
  template: `
    <div class="page">

      <a routerLink="/training/trainers" class="back-link">
        <mat-icon class="rtl-flip">arrow_back</mat-icon>
        <span>{{ 'training.trainers' | t }}</span>
      </a>

      @if (loading()) {
        <div class="loading-block"><mat-spinner diameter="32"></mat-spinner></div>
      } @else if (trainer(); as t) {

        <!-- Header card -->
        <div class="card card-padded trainer-hero">
          <div class="trainer-hero-left">
            <div class="trainer-hero-avatar">{{ initials(t) }}</div>
            <div>
              <h1 class="trainer-hero-name">{{ t.firstName }} {{ t.lastName }}</h1>
              <p class="trainer-hero-email">{{ t.email }}</p>
              @if (t.bio) { <p class="trainer-hero-bio">{{ t.bio }}</p> }
              @if (t.specialties) {
                <div class="trainer-tags">
                  @for (s of (t.specialties.split(',')); track s) {
                    <span class="trainer-tag">{{ s.trim() }}</span>
                  }
                </div>
              }
            </div>
          </div>
          <div class="trainer-hero-right">
            <button class="btn btn-primary" (click)="openBookDialog()">
              <mat-icon>add</mat-icon>
              <span>{{ 'training.book_session' | t }}</span>
            </button>
          </div>
        </div>

        <!-- Quick stats -->
        @if (earnings(); as e) {
          <div class="quick-stats">
            <div class="card card-padded">
              <p class="qs-label">{{ 'training.completed_30d' | t }}</p>
              <p class="qs-num">{{ e.completedCount }}</p>
            </div>
            <div class="card card-padded">
              <p class="qs-label">{{ 'training.gross_30d' | t }}</p>
              <p class="qs-num">{{ e.grossRevenue.toFixed(0) }} <span class="qs-currency">{{ e.currency }}</span></p>
            </div>
            <div class="card card-padded">
              <p class="qs-label">{{ 'training.payout_30d' | t }}</p>
              <p class="qs-num qs-accent">{{ e.trainerPayout.toFixed(0) }} <span class="qs-currency">{{ e.currency }}</span></p>
            </div>
            <div class="card card-padded">
              <p class="qs-label">{{ 'training.gym_take_30d' | t }}</p>
              <p class="qs-num">{{ e.gymRevenue.toFixed(0) }} <span class="qs-currency">{{ e.currency }}</span></p>
            </div>
          </div>
        }

        <!-- Tabs -->
        <div class="card tab-card">
          <mat-tab-group>

            <!-- Sessions tab -->
            <mat-tab [label]="'training.sessions' | t">
              <div class="tab-body">
                @if (sessions().length === 0) {
                  <p class="empty-msg">{{ 'training.no_sessions' | t }}</p>
                } @else {
                  <div class="session-list">
                    @for (s of sessions(); track s.id) {
                      <div class="session-row">
                        <div class="session-status" [attr.data-status]="s.status">
                          <mat-icon>{{ statusIcon(s.status) }}</mat-icon>
                        </div>
                        <div class="session-main">
                          <p class="session-member">{{ s.memberName }}</p>
                          <p class="session-time">
                            {{ formatDateTime(s.startsAt) }} · {{ s.durationMinutes }} min
                          </p>
                        </div>
                        <div class="session-meta">
                          <p class="session-price">{{ s.price.toFixed(0) }} {{ s.currency }}</p>
                          <span class="pill" [ngClass]="statusPillClass(s.status)">
                            {{ ('training.status.' + s.status.toLowerCase()) | t }}
                          </span>
                        </div>
                        @if (s.status === 'SCHEDULED') {
                          <div class="session-actions">
                            <button class="btn btn-sm btn-primary" (click)="complete(s)" title="{{ 'training.action.complete' | t }}">
                              <mat-icon>check</mat-icon>
                            </button>
                            <button class="btn btn-sm" (click)="noShow(s)" title="{{ 'training.action.no_show' | t }}">
                              <mat-icon>person_off</mat-icon>
                            </button>
                            <button class="btn btn-sm" (click)="cancel(s)" title="{{ 'common.cancel' | t }}">
                              <mat-icon>close</mat-icon>
                            </button>
                          </div>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
            </mat-tab>

            <!-- Clients tab -->
            <mat-tab [label]="'training.clients' | t">
              <div class="tab-body">
                @if (clients().length === 0) {
                  <p class="empty-msg">{{ 'training.no_clients' | t }}</p>
                } @else {
                  <div class="client-list">
                    @for (a of clients(); track a.id) {
                      <a [routerLink]="['/members', a.memberId]" class="client-row">
                        <div class="client-avatar">{{ memberInitials(a.memberName) }}</div>
                        <div class="client-main">
                          <p class="client-name">{{ a.memberName }}</p>
                          <p class="client-since">{{ 'training.since' | t }} {{ a.startDate }}</p>
                        </div>
                        @if (a.notes) {
                          <p class="client-notes">{{ a.notes }}</p>
                        }
                        <mat-icon class="client-arrow rtl-flip">chevron_right</mat-icon>
                      </a>
                    }
                  </div>
                }
              </div>
            </mat-tab>

          </mat-tab-group>
        </div>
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
      margin-bottom: 16px;
    }
    .back-link:hover { color: var(--text); }
    .back-link mat-icon { font-size: 16px; height: 16px; width: 16px; }

    .loading-block { display: flex; justify-content: center; padding: 60px 0; }

    /* Hero */
    .trainer-hero {
      display: flex; justify-content: space-between; gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .trainer-hero-left { display: flex; gap: 16px; align-items: flex-start; flex: 1; min-width: 0; }
    .trainer-hero-avatar {
      width: 64px; height: 64px;
      border-radius: 50%;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
      font-size: 22px; font-weight: 700;
      flex-shrink: 0;
    }
    .trainer-hero-name {
      font-size: 22px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .trainer-hero-email {
      font-size: 13px; color: var(--text-muted); margin: 2px 0 0;
      font-family: var(--font-mono);
    }
    .trainer-hero-bio {
      font-size: 14px; color: var(--text); margin: 12px 0;
      line-height: 1.5;
    }
    .trainer-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .trainer-tag {
      font-size: 11px; padding: 3px 10px;
      background: var(--bg-subtle); color: var(--text-muted);
      border-radius: 999px;
    }

    /* Quick stats */
    .quick-stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .qs-label {
      font-size: 11px; color: var(--text-muted);
      text-transform: uppercase; letter-spacing: 0.05em;
      margin: 0 0 8px;
    }
    .qs-num {
      font-size: 24px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .qs-num.qs-accent { color: var(--accent); }
    .qs-currency { font-size: 13px; color: var(--text-muted); font-weight: 500; }

    /* Tabs */
    .tab-card { padding: 0; overflow: hidden; }
    .tab-body { padding: 16px 20px; }
    .empty-msg {
      text-align: center; color: var(--text-muted); padding: 32px 0;
    }

    /* Session rows */
    .session-list { display: flex; flex-direction: column; }
    .session-row {
      display: flex; align-items: center; gap: 12px;
      padding: 12px 0;
      border-top: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .session-row:first-child { border-top: none; }
    .session-status {
      width: 36px; height: 36px;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      background: var(--bg-subtle); color: var(--text-muted);
    }
    .session-status[data-status="COMPLETED"] {
      background: color-mix(in srgb, var(--success) 15%, transparent);
      color: var(--success);
    }
    .session-status[data-status="NO_SHOW"] {
      background: color-mix(in srgb, var(--warning) 15%, transparent);
      color: var(--warning);
    }
    .session-status[data-status="CANCELLED"] {
      background: color-mix(in srgb, var(--danger) 12%, transparent);
      color: var(--danger);
    }
    .session-status mat-icon { font-size: 18px; height: 18px; width: 18px; }

    .session-main { flex: 1; min-width: 160px; }
    .session-member { font-size: 14px; font-weight: 600; color: var(--text); margin: 0; }
    .session-time { font-size: 12px; color: var(--text-muted); margin: 2px 0 0; }
    .session-meta {
      text-align: end;
      display: flex; flex-direction: column; gap: 4px; align-items: flex-end;
    }
    .session-price { font-size: 14px; font-weight: 600; color: var(--text); margin: 0; }
    .session-actions { display: flex; gap: 4px; }
    .session-actions .btn { padding: 6px 8px; }

    /* Client rows */
    .client-list { display: flex; flex-direction: column; }
    .client-row {
      display: flex; align-items: center; gap: 12px;
      padding: 12px 0;
      border-top: 1px solid var(--border);
      text-decoration: none;
      color: var(--text);
    }
    .client-row:first-child { border-top: none; }
    .client-row:hover { background: var(--bg-hover); }
    .client-avatar {
      width: 36px; height: 36px;
      border-radius: 50%;
      background: var(--bg-subtle);
      color: var(--text-muted);
      display: flex; align-items: center; justify-content: center;
      font-size: 13px; font-weight: 600;
      flex-shrink: 0;
    }
    .client-main { flex: 1; min-width: 0; }
    .client-name { font-size: 14px; font-weight: 600; color: var(--text); margin: 0; }
    .client-since { font-size: 12px; color: var(--text-muted); margin: 2px 0 0; }
    .client-notes {
      font-size: 12px; color: var(--text-muted); margin: 0;
      max-width: 280px;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .client-arrow { color: async var(--text-faint); flex-shrink: 0; }
  `],
})
export class TrainerDetailComponent implements OnInit {
  id = input.required<string>();

  private api = inject(TrainingApi);

  private confirm = inject(ConfirmService);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private i18n = inject(I18nService);

  loading = signal(true);
  trainer = signal<Trainer | null>(null);
  sessions = signal<PTSession[]>([]);
  clients = signal<Assignment[]>([]);
  earnings = signal<TrainerEarnings | null>(null);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.getTrainer(this.id()).subscribe(t => {
      this.trainer.set(t);
      this.loading.set(false);
    });

    // Sessions in last 30 days + next 30 days
    const today = new Date();
    const from = new Date(today); from.setDate(today.getDate() - 30);
    const to = new Date(today); to.setDate(today.getDate() + 30);
    this.api.sessions({
      from: this.iso(from), to: this.iso(to), trainerId: this.id(),
    }).subscribe(ss => this.sessions.set(ss));

    this.api.trainerMembers(this.id()).subscribe(cs => this.clients.set(cs));

    // Earnings for last 30 days
    const from30 = new Date(today); from30.setDate(today.getDate() - 30);
    this.api.trainerEarnings(this.id(), this.iso(from30), this.iso(today))
      .subscribe(e => this.earnings.set(e));
  }

  openBookDialog(): void {
    this.dialog.open(BookSessionDialog, {
      data: { trainer: this.trainer() },
      width: '560px',
    }).afterClosed().subscribe(saved => {
      if (saved) this.load();
    });
  }

  async complete(s: PTSession): Promise<void> {
    const ok = await this.confirm.info({
      title: 'Mark this session as completed?',
      message: 'The session will count toward the member\'s package usage and trainer commissions.',
      confirmLabel: 'Mark completed',
    });
    if (!ok) return;
    this.api.complete(s.id).subscribe(() => {
      this.snack.open('Session completed.', 'OK', { duration: 2000 });
      this.load();
    });
  }
  async noShow(s: PTSession): Promise<void> {
    const ok = await this.confirm.warn({ title: 'Mark this session as no-show?', message: 'The session will be marked complete and the member will be charged.', confirmLabel: 'Mark no-show' });
    if (!ok) return;
    this.api.noShow(s.id).subscribe(() => {
      this.snack.open('Marked as no-show.', 'OK', { duration: 2000 });
      this.load();
    });
  }
  async cancel(s: PTSession): Promise<void> {
    const ok = await this.confirm.warn({ title: 'Cancel this session?', message: 'The session won\'t take place. The member won\'t be charged.', confirmLabel: 'Cancel session' });
    if (!ok) return;
    this.api.cancel(s.id).subscribe(() => {
      this.snack.open('Session cancelled.', 'OK', { duration: 2000 });
      this.load();
    });
  }

  initials(t: Trainer): string {
    return ((t.firstName?.[0] ?? '') + (t.lastName?.[0] ?? '')).toUpperCase() || 'T';
  }
  memberInitials(name?: string): string {
    if (!name) return '?';
    const parts = name.split(' ');
    return (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
  }
  statusIcon(s: string): string {
    return ({ SCHEDULED: 'schedule', COMPLETED: 'check', NO_SHOW: 'person_off', CANCELLED: 'close' } as any)[s] ?? 'help';
  }
  statusPillClass(s: string): string {
    return ({ SCHEDULED: 'pill-trial', COMPLETED: 'pill-active', NO_SHOW: 'pill-past-due', CANCELLED: 'pill-cancelled' } as any)[s] ?? '';
  }
  formatDateTime(s: string): string {
    return new Date(s).toLocaleString(this.i18n.lang(), {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  }
  private iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
}
