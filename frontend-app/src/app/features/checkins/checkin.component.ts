import { Component, OnInit, ViewChild, ElementRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { debounceTime, Subject } from 'rxjs';
import { MemberApi } from '@core/services/member.api';
import { CheckInApi } from '@core/services/plan.api';
import { Member } from '@core/models/models';

@Component({
  selector: 'app-checkin',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="min-h-full bg-[var(--text)] text-[var(--bg-elevated)]">
      <div class="max-w-3xl mx-auto p-8 py-16">

        <header class="text-center mb-12">
          <p class="text-xs font-mono uppercase tracking-[0.3em] text-[var(--accent)] mb-3">// Front desk</p>
          <h1 class="font-bold text-6xl md:text-7xl">
            CHECK <span class="text-[var(--accent)]">IN</span>.
          </h1>
          <p class="text-[var(--text-muted)] mt-3 font-mono text-sm">
            Search a member or scan their code to log a visit.
          </p>
        </header>

        <!-- Search -->
        <div class="bg-[var(--bg-hover)] border border-[var(--border-strong)] flex items-center mb-2">
          <mat-icon class="ml-5 text-3xl text-[var(--text-muted)]">search</mat-icon>
          <input
            #searchInput
            type="text"
            [ngModel]="query()"
            (ngModelChange)="onQuery($event)"
            placeholder="Type a name, email, or code..."
            autofocus
            class="flex-1 px-4 py-6 outline-none bg-transparent text-2xl font-semibold tracking-tight tracking-wide text-[var(--bg-elevated)]">
          @if (query()) {
            <button (click)="clear()" class="px-5 text-[var(--text-muted)] hover:text-[var(--accent)]">
              <mat-icon>close</mat-icon>
            </button>
          }
        </div>

        <!-- Results -->
        @if (query() && results().length > 0) {
          <div class="space-y-1">
            @for (m of results(); track m.id) {
              <button (click)="check(m)"
                      class="w-full bg-[var(--bg-hover)] hover:bg-[var(--accent)] transition-colors p-5 flex items-center gap-5 text-left group">
                <div class="w-14 h-14 bg-[var(--accent)] group-hover:bg-[var(--text)] flex items-center justify-center font-semibold tracking-tight text-xl flex-shrink-0">
                  {{ initials(m) }}
                </div>
                <div class="flex-1">
                  <div class="font-semibold tracking-tight text-2xl">{{ m.firstName }} {{ m.lastName }}</div>
                  <div class="text-xs font-mono text-[var(--text-muted)] group-hover:text-[var(--bg-elevated)] mt-1">
                    {{ m.memberCode }} · {{ m.email || 'no email' }}
                  </div>
                </div>
                <div class="text-right">
                  <span class="pill" [ngClass]="m.status === 'ACTIVE' ? 'pill-active' : 'pill-inactive'">
                    {{ m.status }}
                  </span>
                </div>
                <mat-icon class="text-2xl">arrow_forward</mat-icon>
              </button>
            }
          </div>
        } @else if (query() && results().length === 0) {
          <div class="bg-[var(--bg-hover)] py-12 text-center font-mono uppercase tracking-widest text-[var(--text-muted)]">
            No matches
          </div>
        }

        <!-- Last check-in feedback -->
        @if (lastCheckIn(); as last) {
          <div class="mt-8 bg-[var(--success)] text-[var(--text)] p-6 flex items-center gap-4 border-l-8 border-[var(--accent)]">
            <mat-icon class="text-4xl">check_circle</mat-icon>
            <div>
              <div class="font-semibold tracking-tight text-2xl">{{ last.firstName }} {{ last.lastName }} CHECKED IN</div>
              <div class="text-xs font-mono uppercase tracking-widest opacity-70 mt-1">
                {{ last.timestamp }}
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class CheckinComponent implements OnInit {
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  private memberApi = inject(MemberApi);
  private checkInApi = inject(CheckInApi);
  private snack = inject(MatSnackBar);

  query = signal('');
  results = signal<Member[]>([]);
  lastCheckIn = signal<{ firstName: string; lastName: string; timestamp: string } | null>(null);

  private trigger = new Subject<string>();

  ngOnInit(): void {
    this.trigger.pipe(debounceTime(250)).subscribe(q => this.search(q));
  }

  onQuery(q: string): void {
    this.query.set(q);
    if (!q) { this.results.set([]); return; }
    this.trigger.next(q);
  }

  search(q: string): void {
    this.memberApi.list({ search: q, size: 8 }).subscribe(p => this.results.set(p.content));
  }

  clear(): void {
    this.query.set('');
    this.results.set([]);
    this.searchInput?.nativeElement.focus();
  }

  check(m: Member): void {
    this.checkInApi.create(m.id, 'MANUAL').subscribe({
      next: () => {
        this.lastCheckIn.set({
          firstName: m.firstName,
          lastName: m.lastName,
          timestamp: new Date().toLocaleTimeString(),
        });
        this.clear();
      },
      error: () => this.snack.open('Check-in failed.', 'OK', { duration: 3000 }),
    });
  }

  initials(m: Member): string {
    return ((m.firstName?.[0] ?? '') + (m.lastName?.[0] ?? '')).toUpperCase();
  }
}
