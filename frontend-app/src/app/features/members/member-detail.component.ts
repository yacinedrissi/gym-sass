import { Component, OnInit, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MemberApi } from '@core/services/member.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { CheckInApi, SubscriptionApi } from '@core/services/plan.api';
import { NotificationApi, Notification, NotificationKind } from '@core/services/notification.api';
import { Member, Subscription } from '@core/models/models';
import { SendSmsDialog } from '../notifications/send-sms.dialog';
import { BodyMetricsComponent } from '../metrics/body-metrics.component';

@Component({
  selector: 'app-member-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule, MatTabsModule, MatDialogModule, BodyMetricsComponent, TranslatePipe],
  template: `
    @if (loading()) {
      <div class="flex justify-center py-32"><mat-spinner diameter="40"></mat-spinner></div>
    } @else if (member(); as m) {
      <div class="p-8 max-w-[1200px] mx-auto">

        <a routerLink="/members" class="inline-flex items-center gap-2 text-sm font-mono uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--accent)] mb-6">
          <mat-icon class="text-base">arrow_back</mat-icon>
          <span>{{ 'nav.members' | t }}</span>
        </a>

        <!-- Hero -->
        <div class="bg-[var(--text)] text-[var(--bg-elevated)] p-8 mb-1 relative overflow-hidden">
          <div class="absolute -right-16 -top-16 w-48 h-48 border-[20px] border-[var(--accent)] opacity-20 rotate-12"></div>
          <div class="flex items-start gap-6 relative z-10">
            <div class="w-24 h-24 bg-[var(--accent)] flex items-center justify-center font-semibold tracking-tight text-4xl">
              {{ initials(m) }}
            </div>
            <div class="flex-1">
              <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">// {{ m.memberCode }}</p>
              <h1 class="font-bold text-5xl">{{ m.firstName }} {{ m.lastName }}</h1>
              <div class="flex flex-wrap gap-6 mt-4 text-sm text-[var(--border)]">
                @if (m.email) {
                  <span class="flex items-center gap-2"><mat-icon class="text-base">mail</mat-icon>{{ m.email }}</span>
                }
                @if (m.phone) {
                  <span class="flex items-center gap-2"><mat-icon class="text-base">phone</mat-icon>{{ m.phone }}</span>
                }
                <span class="flex items-center gap-2"><mat-icon class="text-base">event</mat-icon>Joined {{ m.joinedAt }}</span>
              </div>
            </div>
            <span class="pill" [ngClass]="statusClass(m.status)">{{ m.status }}</span>
          </div>

          <div class="flex gap-3 mt-6 relative z-10">
            <button class="btn btn-primary flex items-center gap-2" (click)="checkIn()">
              <mat-icon>login</mat-icon>
              <span>{{ 'member_detail.check_in' | t }}</span>
            </button>
            <button class="btn flex items-center gap-2"
                    style="background: var(--success); color: var(--text)"
                    (click)="sendSms()" [disabled]="!m.phone">
              <mat-icon>sms</mat-icon>
              <span>{{ "notifications.dialog.send_sms" | t }}</span>
            </button>
            <button class="btn" style="background: var(--border-strong); color: var(--bg-elevated)">
              <mat-icon>edit</mat-icon>
            </button>
          </div>
        </div>

        <!-- Tabs -->
        <mat-tab-group class="bg-white border border-[var(--border)]">

          <mat-tab label="Profile">
            <div class="p-6 grid md:grid-cols-2 gap-6">
              <div>
                <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-2">Personal</p>
                <dl class="space-y-2 text-sm">
                  <div class="flex justify-between border-b border-[var(--border)] py-2">
                    <dt class="text-[var(--text-muted)]">{{ 'create_member.dob' | t }}</dt>
                    <dd class="font-mono">{{ m.dateOfBirth || '—' }}</dd>
                  </div>
                  <div class="flex justify-between border-b border-[var(--border)] py-2">
                    <dt class="text-[var(--text-muted)]">Gender</dt>
                    <dd class="font-mono">{{ m.gender || '—' }}</dd>
                  </div>
                  <div class="flex justify-between border-b border-[var(--border)] py-2">
                    <dt class="text-[var(--text-muted)]">Address</dt>
                    <dd class="font-mono text-right max-w-[60%]">{{ m.address || '—' }}</dd>
                  </div>
                </dl>
              </div>
              <div>
                <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-2">Emergency</p>
                <dl class="space-y-2 text-sm">
                  <div class="flex justify-between border-b border-[var(--border)] py-2">
                    <dt class="text-[var(--text-muted)]">{{ 'member_detail.contact_name' | t }}</dt>
                    <dd class="font-mono">{{ m.emergencyContactName || '—' }}</dd>
                  </div>
                  <div class="flex justify-between border-b border-[var(--border)] py-2">
                    <dt class="text-[var(--text-muted)]">{{ 'member_detail.contact_phone' | t }}</dt>
                    <dd class="font-mono">{{ m.emergencyContactPhone || '—' }}</dd>
                  </div>
                </dl>
                @if (m.notes) {
                  <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mt-6 mb-2">Notes</p>
                  <p class="text-sm">{{ m.notes }}</p>
                }
              </div>
            </div>
          </mat-tab>

          <mat-tab label="Subscriptions">
            <div class="p-6">
              @if (subscriptions().length === 0) {
                <p class="text-sm text-[var(--text-muted)] py-8 text-center font-mono uppercase tracking-widest">
                  No subscriptions yet
                </p>
              } @else {
                <table class="data-table">
                  <thead>
                    <tr><th>{{ "common.status" | t }}</th><th>{{ 'common.start_date' | t }}</th><th>{{ 'common.end_date' | t }}</th><th>{{ 'subscribe.auto_renew' | t }}</th></tr>
                  </thead>
                  <tbody>
                    @for (s of subscriptions(); track s.id) {
                      <tr>
                        <td><span class="pill pill-active">{{ s.status }}</span></td>
                        <td class="font-mono">{{ s.startDate }}</td>
                        <td class="font-mono">{{ s.endDate || '—' }}</td>
                        <td>{{ s.cancelAtPeriodEnd ? 'No' : 'Yes' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              }
            </div>
          </mat-tab>

          <mat-tab label="Activity">
            <div class="p-6 text-sm text-[var(--text-muted)] font-mono uppercase tracking-widest text-center py-8">
              Check-in history coming next
            </div>
          </mat-tab>

          <mat-tab label="Body Metrics">
            <div class="p-6">
              <app-body-metrics [memberId]="m.id"></app-body-metrics>
            </div>
          </mat-tab>

          <mat-tab label="Notifications">
            <div class="p-6">
              @if (notifications().length === 0) {
                <div class="text-center py-8">
                  <mat-icon class="text-5xl text-[var(--text-muted)] opacity-40">sms</mat-icon>
                  <p class="mt-3 font-mono uppercase tracking-widest text-sm text-[var(--text-muted)]">
                    No messages sent yet
                  </p>
                </div>
              } @else {
                <div class="space-y-3">
                  @for (n of notifications(); track n.id) {
                    <div class="border border-[var(--border)] p-4">
                      <div class="flex items-start justify-between gap-4">
                        <div class="flex-1">
                          <div class="flex items-center gap-2 mb-1">
                            <span class="pill text-[10px]" [ngClass]="kindClass(n.kind)">{{ n.kind.replace('_', ' ') }}</span>
                            @if (n.status === 'SENT') {
                              <span class="text-xs font-mono text-[var(--success)]">✓ SENT</span>
                            } @else if (n.status === 'FAILED') {
                              <span class="text-xs font-mono text-[var(--accent)]">✗ FAILED</span>
                            }
                          </div>
                          <p class="text-sm">{{ n.body }}</p>
                          @if (n.errorMessage) {
                            <p class="text-xs text-[var(--accent)] mt-1 font-mono">{{ n.errorMessage }}</p>
                          }
                        </div>
                        <div class="text-right">
                          <p class="text-xs font-mono text-[var(--text-muted)]">{{ formatDateTime(n.createdAt) }}</p>
                          <p class="text-[10px] font-mono text-[var(--text-muted)]">{{ n.recipient }}</p>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          </mat-tab>

        </mat-tab-group>
      </div>
    }
  `,
})
export class MemberDetailComponent implements OnInit {
  id = input.required<string>();

  private memberApi = inject(MemberApi);
  private subApi = inject(SubscriptionApi);
  private checkInApi = inject(CheckInApi);
  private notifApi = inject(NotificationApi);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);

  member = signal<Member | null>(null);
  subscriptions = signal<Subscription[]>([]);
  notifications = signal<Notification[]>([]);
  loading = signal(true);

  ngOnInit(): void {
    this.memberApi.get(this.id()).subscribe({
      next: m => { this.member.set(m); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
    this.subApi.byMember(this.id()).subscribe(s => this.subscriptions.set(s));
    this.notifApi.forMember(this.id()).subscribe(n => this.notifications.set(n));
  }

  checkIn(): void {
    this.checkInApi.create(this.id(), 'MANUAL').subscribe(() => {
      this.snack.open('Member checked in!', 'OK', { duration: 2500 });
    });
  }

  sendSms(): void {
    const m = this.member();
    if (!m) return;
    this.dialog.open(SendSmsDialog, { width: '520px', data: { member: m } })
      .afterClosed().subscribe(sent => {
        if (sent) {
          this.notifApi.forMember(this.id()).subscribe(n => this.notifications.set(n));
        }
      });
  }

  initials(m: Member): string {
    return ((m.firstName?.[0] ?? '') + (m.lastName?.[0] ?? '')).toUpperCase();
  }

  statusClass(status: string): string {
    return {
      ACTIVE: 'pill-active',
      INACTIVE: 'pill-inactive',
      SUSPENDED: 'pill-suspended',
      CANCELLED: 'pill-cancelled',
    }[status] ?? 'pill-inactive';
  }

  kindClass(k: NotificationKind): string {
    return {
      SUBSCRIPTION_EXPIRING: 'pill-inactive',
      SUBSCRIPTION_EXPIRED: 'pill-suspended',
      PAYMENT_FAILED: 'pill-suspended',
      WELCOME: 'pill-active',
      MANUAL: 'pill-active',
      OTHER: 'pill-inactive',
    }[k] ?? 'pill-inactive';
  }

  formatDateTime(s: string): string {
    return new Date(s).toLocaleString();
  }
}
