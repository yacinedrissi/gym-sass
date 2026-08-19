import { Component, Inject, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ClassApi, ClassSession, Booking } from '@core/services/class.api';
import { MemberApi } from '@core/services/member.api';
import { Member } from '@core/models/models';
import { AuthService } from '@core/auth/auth.service';
import { ConfirmService } from '../../shared/dialogs/confirm.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'session-detail-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title class="session-title"
        [style.background]="data.session.colorHex">
      <div>
        <p class="session-title-name">{{ data.session.className }}</p>
        <p class="session-title-meta">
          {{ formatDateTime(data.session.startsAt) }}
          @if (data.session.room) { · {{ data.session.room }} }
          @if (data.session.trainerName) { · {{ data.session.trainerName }} }
        </p>
      </div>
    </h2>

    <mat-dialog-content>
      <div class="grid grid-cols-3 gap-4 mb-4 pb-4 border-b border-[var(--border)]">
        <div>
          <p class="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Capacity</p>
          <p class="font-semibold tracking-tight text-3xl mt-1">{{ data.session.bookedCount }}/{{ data.session.capacity }}</p>
        </div>
        <div>
          <p class="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Status</p>
          <p class="font-mono uppercase mt-2">{{ data.session.status }}</p>
        </div>
        <div class="text-right">
          @if (canManage() && data.session.status === 'SCHEDULED') {
            <button class="btn text-xs" style="background:var(--accent);color:var(--bg-elevated)"
                    (click)="cancelSession()">
              <mat-icon class="text-base">block</mat-icon>
              <span class="ml-1">{{ 'schedule.cancel_session' | t }}</span>
            </button>
          }
        </div>
      </div>

      <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-3">Roster</p>

        @if (loading()) {
          <div class="flex justify-center py-8"><mat-spinner diameter="32"></mat-spinner></div>
        } @else {
          @if (bookings().length === 0) {
            <p class="text-center py-8 text-sm font-mono text-[var(--text-muted)]">No bookings yet.</p>
          } @else {
            <div class="space-y-1">
              @for (b of bookings(); track b.id) {
                <div class="flex items-center justify-between p-3 border border-[var(--border)]">
                  <div class="flex items-center gap-3">
                    <div class="w-8 h-8 bg-[var(--text)] text-[var(--bg-elevated)] flex items-center justify-center text-xs font-semibold tracking-tight">
                      {{ memberInitials(b.memberId) }}
                    </div>
                    <div>
                      <p class="text-sm font-medium">{{ memberName(b.memberId) }}</p>
                      <p class="text-[10px] font-mono text-[var(--text-muted)]">
                        {{ b.status }}
                        @if (b.waitlistPosition) { · #{{ b.waitlistPosition }} on waitlist }
                      </p>
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    @if (b.status === 'CONFIRMED' && canManage()) {
                      <button (click)="markAttended(b)" class="text-xs font-mono uppercase tracking-widest px-2 py-1 hover:bg-[var(--border)]">
                        ✓ ATTENDED
                      </button>
                    }
                    @if (b.status === 'ATTENDED') {
                      <span class="text-xs font-mono text-[var(--success)]">✓ ATTENDED</span>
                    }
                    @if ((b.status === 'CONFIRMED' || b.status === 'WAITLISTED') && canManage()) {
                      <button (click)="cancelBooking(b)" class="text-[var(--text-muted)] hover:text-[var(--accent)]">
                        <mat-icon class="text-base">close</mat-icon>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          }
        }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-dialog-close class="btn">{{ 'common.close' | t }}</button>
    </mat-dialog-actions>
  `,
  styles: [`
    /* Session-detail's title is colored to match the class color, so it
       overrides the default title styles. We use the !important to win
       against the global mat-mdc-dialog-title rule in global.css. */
    .session-title {
      color: white !important;
      padding: 18px 24px !important;
      border-bottom: none !important;
      margin: 0 !important;
    }
    .session-title-name {
      font-size: 18px; font-weight: 700; margin: 0;
      letter-spacing: -0.01em;
    }
    .session-title-meta {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px; opacity: 0.92; margin: 4px 0 0;
    }
  `],
})
export class SessionDetailDialog implements OnInit {
  private api = inject(ClassApi);
  private confirm = inject(ConfirmService);
  private memberApi = inject(MemberApi);
  private auth = inject(AuthService);
  private ref = inject(MatDialogRef<SessionDetailDialog>);
  private snack = inject(MatSnackBar);

  loading = signal(true);
  bookings = signal<Booking[]>([]);
  members = signal<Map<string, Member>>(new Map());

  canManage = () => {
    const r = this.auth.user()?.roles ?? [];
    return r.includes('GYM_OWNER') || r.includes('GYM_STAFF') || r.includes('TRAINER');
  };

  constructor(@Inject(MAT_DIALOG_DATA) public data: { session: ClassSession }) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.sessionBookings(this.data.session.id).subscribe(bks => {
      this.bookings.set(bks);
      // Hydrate member names — naive but fine for typical class sizes
      const map = new Map<string, Member>();
      let pending = bks.length;
      if (pending === 0) { this.members.set(map); this.loading.set(false); return; }
      for (const b of bks) {
        this.memberApi.get(b.memberId).subscribe({
          next: m => {
            map.set(m.id, m);
            if (--pending === 0) { this.members.set(new Map(map)); this.loading.set(false); }
          },
          error: () => { if (--pending === 0) { this.members.set(new Map(map)); this.loading.set(false); } },
        });
      }
    });
  }

  memberName(id: string): string {
    const m = this.members().get(id);
    return m ? `${m.firstName} ${m.lastName}` : id.substring(0, 8);
  }

  memberInitials(id: string): string {
    const m = this.members().get(id);
    if (!m) return '?';
    return ((m.firstName?.[0] ?? '') + (m.lastName?.[0] ?? '')).toUpperCase();
  }

  async cancelSession(): Promise<void> {
    const ok = await this.confirm.warn({ title: 'Cancel this session?', message: 'All bookings will be cancelled and members will be notified. This cannot be undone.', confirmLabel: 'Cancel session' });
    if (!ok) return;
    this.api.cancelSession(this.data.session.id).subscribe(() => {
      this.snack.open('Session cancelled.', 'OK', { duration: 2500 });
      this.ref.close(true);
    });
  }

  cancelBooking(b: Booking): void {
    this.api.cancelBooking(b.id).subscribe(() => {
      this.snack.open('Booking cancelled.', 'OK', { duration: 2500 });
      this.load();
    });
  }

  markAttended(b: Booking): void {
    this.api.markAttended(b.id).subscribe(() => {
      this.snack.open('Marked attended.', 'OK', { duration: 2000 });
      this.load();
    });
  }

  formatDateTime(s: string): string {
    return new Date(s).toLocaleString([], {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }
}
