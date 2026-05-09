import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ClassApi, ClassSession } from '@core/services/class.api';
import { MeApi } from '@core/services/me.api';

interface DayCol {
  date: Date;
  short: string;
  sessions: ClassSession[];
}

@Component({
  selector: 'app-portal-classes',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="max-w-4xl mx-auto p-6">
      <header class="mb-4">
        <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-1">// Schedule</p>
        <h1 class="font-bold text-4xl">CLASSES.</h1>
      </header>

      <!-- Week nav -->
      <div class="flex items-center justify-between mb-1 bg-white border border-[var(--border)] px-4 py-2">
        <button (click)="prev()" class="p-2 hover:bg-[var(--border)]"><mat-icon>chevron_left</mat-icon></button>
        <span class="font-semibold tracking-tight text-xl">{{ weekLabel() }}</span>
        <button (click)="next()" class="p-2 hover:bg-[var(--border)]"><mat-icon>chevron_right</mat-icon></button>
      </div>

      @if (loading()) {
        <div class="flex justify-center py-12"><mat-spinner diameter="40"></mat-spinner></div>
      } @else {
        <!-- Stack of days for mobile-first member experience -->
        <div class="space-y-1">
          @for (col of week(); track col.date.getTime()) {
            <section class="bg-white border border-[var(--border)]">
              <div class="px-4 py-2 border-b border-[var(--border)] flex items-baseline justify-between"
                   [ngClass]="isToday(col.date) ? 'bg-[var(--accent)] text-[var(--bg-elevated)]' : ''">
                <p class="font-semibold tracking-tight text-lg">{{ col.short }} · {{ col.date.getDate() }}</p>
                @if (isToday(col.date)) {
                  <span class="text-[10px] font-mono uppercase tracking-widest opacity-80">TODAY</span>
                }
              </div>
              @if (col.sessions.length === 0) {
                <p class="px-4 py-4 text-sm font-mono text-[var(--text-muted)] text-center">No classes</p>
              } @else {
                <div class="divide-y divide-[var(--border)]">
                  @for (s of col.sessions; track s.id) {
                    <div class="px-4 py-3 flex items-center gap-3"
                         [class.opacity-50]="s.status === 'CANCELLED'">
                      <div class="w-1 self-stretch min-h-12" [style.background]="s.colorHex"></div>
                      <div class="flex-1">
                        <div class="flex items-baseline gap-2">
                          <p class="font-mono text-xs">{{ formatTime(s.startsAt) }}</p>
                          <p class="text-xs text-[var(--text-muted)]">·</p>
                          <p class="font-medium">{{ s.className }}</p>
                        </div>
                        <p class="text-xs font-mono text-[var(--text-muted)] mt-1">
                          @if (s.room) { {{ s.room }} · }
                          {{ s.bookedCount }}/{{ s.capacity }}
                          @if (s.bookedCount >= s.capacity && !s.memberIsBooked) {
                            <span class="text-[var(--accent)]"> · WAITLIST</span>
                          }
                        </p>
                      </div>
                      @if (s.status === 'CANCELLED') {
                        <span class="text-[10px] font-mono text-[var(--accent)] uppercase tracking-widest">CANCELLED</span>
                      } @else if (s.memberIsBooked) {
                        <button (click)="cancel(s)" class="text-xs font-mono uppercase tracking-widest px-3 py-2 bg-[var(--border)] hover:bg-[var(--accent)] hover:text-[var(--bg-elevated)]"
                                [disabled]="working()">
                          @if (s.memberBookingStatus === 'WAITLISTED') {
                            LEAVE WAITLIST
                          } @else {
                            CANCEL
                          }
                        </button>
                      } @else if (isPast(s.startsAt)) {
                        <span class="text-[10px] font-mono text-[var(--text-muted)] uppercase">PAST</span>
                      } @else {
                        <button (click)="book(s)" class="btn btn-primary text-xs"
                                [disabled]="working()">
                          @if (s.bookedCount >= s.capacity) { JOIN WAITLIST } @else { BOOK }
                        </button>
                      }
                    </div>
                  }
                </div>
              }
            </section>
          }
        </div>
      }
    </div>
  `,
})
export class PortalClassesComponent implements OnInit {
  private classApi = inject(ClassApi);
  private meApi = inject(MeApi);
  private snack = inject(MatSnackBar);

  loading = signal(true);
  working = signal(false);
  weekStart = signal<Date>(this.startOfWeek(new Date()));
  sessions = signal<ClassSession[]>([]);
  memberId = signal<string | null>(null);

  week = computed<DayCol[]>(() => {
    const start = this.weekStart();
    const cols: DayCol[] = [];
    const all = this.sessions();
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = d.toDateString();
      cols.push({
        date: d,
        short: d.toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase(),
        sessions: all
          .filter(s => new Date(s.startsAt).toDateString() === key)
          .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
      });
    }
    return cols;
  });

  weekLabel = computed(() => {
    const s = this.weekStart();
    const e = new Date(s); e.setDate(s.getDate() + 6);
    return `${s.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${e.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`.toUpperCase();
  });

  ngOnInit(): void {
    this.meApi.whoami().subscribe(m => {
      this.memberId.set(m.memberId);
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    const start = this.weekStart();
    const end = new Date(start); end.setDate(start.getDate() + 7);
    this.classApi.schedule({
      from: this.iso(start),
      to: this.iso(end),
      memberId: this.memberId() ?? undefined,
    }).subscribe({
      next: list => { this.sessions.set(list); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  prev(): void { const d = new Date(this.weekStart()); d.setDate(d.getDate() - 7); this.weekStart.set(d); this.load(); }
  next(): void { const d = new Date(this.weekStart()); d.setDate(d.getDate() + 7); this.weekStart.set(d); this.load(); }

  isToday(d: Date): boolean { return d.toDateString() === new Date().toDateString(); }
  isPast(iso: string): boolean { return new Date(iso).getTime() < Date.now(); }

  formatTime(s: string): string {
    return new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  book(s: ClassSession): void {
    const id = this.memberId();
    if (!id) return;
    this.working.set(true);
    this.classApi.book(s.id, id).subscribe({
      next: b => {
        this.working.set(false);
        this.snack.open(b.status === 'WAITLISTED' ? `On waitlist (#${b.waitlistPosition})` : 'Booked!', 'OK', { duration: 2500 });
        this.load();
      },
      error: () => this.working.set(false),
    });
  }

  cancel(s: ClassSession): void {
    // Find the booking via the schedule's member booking status — we need to fetch the booking id
    // Easiest path: call upcomingByMember and find this session.
    this.working.set(true);
    this.classApi.upcomingByMember(this.memberId()!).subscribe({
      next: bks => {
        const b = bks.find(x => x.sessionId === s.id);
        if (!b) {
          this.working.set(false);
          this.snack.open('Booking not found.', 'OK', { duration: 2500 });
          return;
        }
        this.classApi.cancelBooking(b.id).subscribe({
          next: () => {
            this.working.set(false);
            this.snack.open('Cancelled.', 'OK', { duration: 2500 });
            this.load();
          },
          error: () => this.working.set(false),
        });
      },
      error: () => this.working.set(false),
    });
  }

  private startOfWeek(d: Date): Date {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    const day = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - day);
    return x;
  }

  private iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
