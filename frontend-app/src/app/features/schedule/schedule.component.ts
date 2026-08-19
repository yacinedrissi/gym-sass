import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ClassApi, ClassSession } from '@core/services/class.api';
import { ClassEditDialog } from './class-edit.dialog';
import { SessionDetailDialog } from './session-detail.dialog';
import { AuthService } from '@core/auth/auth.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

interface DayColumn {
  date: Date;
  label: string;
  short: string;
  sessions: ClassSession[];
}

@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule, MatDialogModule, TranslatePipe],
  template: `
    <div class="p-8 max-w-[1500px] mx-auto">

      <header class="flex items-end justify-between mb-6">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">// On the Floor</p>
          <h1 class="font-bold text-5xl">{{ 'schedule.heading' | t }}</h1>
          <p class="text-sm font-mono text-[var(--text-muted)] mt-2">
            Classes you run. Members book through their portal.
          </p>
        </div>
        @if (canManage()) {
          <button class="btn btn-primary flex items-center gap-3" (click)="openCreate()">
            <mat-icon>add</mat-icon>
            <span>{{ 'schedule.new_class' | t }}</span>
          </button>
        }
      </header>

      <!-- Week navigation -->
      <div class="flex items-center justify-between mb-1 bg-white border border-[var(--border)] px-4 py-2">
        <button (click)="prevWeek()" class="p-2 hover:bg-[var(--border)]">
          <mat-icon>chevron_left</mat-icon>
        </button>
        <div class="font-semibold tracking-tight text-2xl">{{ weekLabel() }}</div>
        <div class="flex items-center gap-2">
          <button (click)="thisWeek()" class="text-xs font-mono uppercase tracking-widest px-3 py-1.5 border border-[var(--border)] hover:bg-[var(--border)]">TODAY</button>
          <button (click)="nextWeek()" class="p-2 hover:bg-[var(--border)]">
            <mat-icon>chevron_right</mat-icon>
          </button>
        </div>
      </div>

      @if (loading()) {
        <div class="flex justify-center py-20"><mat-spinner diameter="40"></mat-spinner></div>
      } @else {
        <!-- Week grid: 7 columns -->
        <div class="grid grid-cols-7 gap-1 bg-[var(--text)]">
          @for (col of week(); track col.date.getTime()) {
            <div class="bg-white min-h-[420px]">
              <div class="border-b border-[var(--border)] p-3 text-center"
                   [class.bg-\\[var\\(--color-blood\\)\\]]="isToday(col.date)"
                   [class.text-\\[var\\(--color-cream\\)\\]]="isToday(col.date)">
                <p class="text-xs font-mono uppercase tracking-widest opacity-70">{{ col.short }}</p>
                <p class="font-semibold tracking-tight text-2xl mt-1">{{ col.date.getDate() }}</p>
              </div>
              <div class="p-2 space-y-2">
                @for (s of col.sessions; track s.id) {
                  <button class="w-full text-left p-2 border-l-4 hover:bg-[var(--border)] transition-colors"
                          [style.border-color]="s.colorHex"
                          [class.opacity-50]="s.status === 'CANCELLED'"
                          (click)="openSession(s)">
                    <p class="text-xs font-mono">{{ formatTime(s.startsAt) }}</p>
                    <p class="font-medium text-sm leading-tight">{{ s.className }}</p>
                    @if (s.room) {
                      <p class="text-[10px] text-[var(--text-muted)] mt-1">{{ s.room }}</p>
                    }
                    <div class="flex items-center justify-between mt-2">
                      <span class="text-[10px] font-mono"
                            [class.text-\\[var\\(--color-blood\\)\\]]="s.bookedCount >= s.capacity">
                        {{ s.bookedCount }}/{{ s.capacity }}
                      </span>
                      @if (s.status === 'CANCELLED') {
                        <span class="text-[10px] font-mono text-[var(--accent)]">CANCELLED</span>
                      }
                    </div>
                  </button>
                }
                @if (col.sessions.length === 0) {
                  <p class="text-center text-xs font-mono text-[var(--text-muted)] py-8 opacity-50">—</p>
                }
              </div>
            </div>
          }
        </div>

        <!-- Class definitions list -->
        <section class="mt-8">
          <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-3">// Templates</p>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-1">
            @for (c of classes(); track c.id) {
              <div class="bg-white border border-[var(--border)] p-4 border-l-4"
                   [style.border-left-color]="c.colorHex">
                <div class="flex items-start justify-between">
                  <div>
                    <p class="font-semibold tracking-tight text-xl">{{ c.name }}</p>
                    <p class="text-xs font-mono text-[var(--text-muted)] uppercase mt-1">
                      {{ c.dayOfWeek }} · {{ c.startTime.substring(0, 5) }} · {{ c.durationMinutes }}MIN
                    </p>
                    @if (c.room) {
                      <p class="text-xs text-[var(--text-muted)]">{{ c.room }}</p>
                    }
                  </div>
                  @if (canManage()) {
                    <button (click)="editClass(c)" class="text-[var(--text-muted)] hover:text-[var(--text)]">
                      <mat-icon class="text-base">edit</mat-icon>
                    </button>
                  }
                </div>
                @if (c.description) {
                  <p class="text-sm mt-2 text-[var(--text-muted)]">{{ c.description }}</p>
                }
                <div class="flex items-center justify-between mt-3 text-xs font-mono">
                  <span>CAP {{ c.capacity }}</span>
                  @if (!c.active) {
                    <span class="text-[var(--accent)]">INACTIVE</span>
                  }
                </div>
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class ScheduleComponent implements OnInit {
  private api = inject(ClassApi);
  private auth = inject(AuthService);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);

  loading = signal(true);
  weekStart = signal<Date>(this.startOfWeek(new Date()));
  sessions = signal<ClassSession[]>([]);
  classes = signal<any[]>([]);

  canManage = () => {
    const r = this.auth.user()?.roles ?? [];
    return r.includes('GYM_OWNER') || r.includes('GYM_STAFF');
  };

  week = computed<DayColumn[]>(() => {
    const start = this.weekStart();
    const cols: DayColumn[] = [];
    const all = this.sessions();
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dayKey = d.toDateString();
      cols.push({
        date: d,
        label: d.toLocaleDateString(undefined, { weekday: 'long' }),
        short: d.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase(),
        sessions: all
          .filter(s => new Date(s.startsAt).toDateString() === dayKey)
          .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
      });
    }
    return cols;
  });

  weekLabel = computed(() => {
    const s = this.weekStart();
    const e = new Date(s); e.setDate(s.getDate() + 6);
    const sM = s.toLocaleDateString(undefined, { month: 'short' });
    const eM = e.toLocaleDateString(undefined, { month: 'short' });
    if (sM === eM) return `${sM.toUpperCase()} ${s.getDate()}–${e.getDate()}, ${e.getFullYear()}`;
    return `${sM} ${s.getDate()} – ${eM} ${e.getDate()}, ${e.getFullYear()}`.toUpperCase();
  });

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    const start = this.weekStart();
    const end = new Date(start); end.setDate(start.getDate() + 7);
    this.api.schedule({ from: this.iso(start), to: this.iso(end) }).subscribe({
      next: list => { this.sessions.set(list); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
    this.api.list().subscribe(c => this.classes.set(c));
  }

  prevWeek(): void { const d = new Date(this.weekStart()); d.setDate(d.getDate() - 7); this.weekStart.set(d); this.load(); }
  nextWeek(): void { const d = new Date(this.weekStart()); d.setDate(d.getDate() + 7); this.weekStart.set(d); this.load(); }
  thisWeek(): void { this.weekStart.set(this.startOfWeek(new Date())); this.load(); }

  isToday(d: Date): boolean {
    const t = new Date();
    return d.toDateString() === t.toDateString();
  }

  formatTime(s: string): string {
    return new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  openCreate(): void {
    this.dialog.open(ClassEditDialog, { width: '560px', data: { gymClass: null } })
      .afterClosed().subscribe(saved => { if (saved) this.load(); });
  }

  editClass(c: any): void {
    this.dialog.open(ClassEditDialog, { width: '560px', data: { gymClass: c } })
      .afterClosed().subscribe(saved => { if (saved) this.load(); });
  }

  openSession(s: ClassSession): void {
    this.dialog.open(SessionDetailDialog, { width: '720px', data: { session: s } })
      .afterClosed().subscribe(changed => { if (changed) this.load(); });
  }

  private startOfWeek(d: Date): Date {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    const day = (x.getDay() + 6) % 7; // Monday = 0
    x.setDate(x.getDate() - day);
    return x;
  }

  private iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
