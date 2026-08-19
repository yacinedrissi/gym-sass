import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NotificationApi, Notification, NotificationKind, NotificationStatus } from '@core/services/notification.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Page } from '@core/models/models';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule,
            MatPaginatorModule, MatSelectModule, MatFormFieldModule, TranslatePipe],
  template: `
    <div class="p-8 max-w-[1400px] mx-auto">
      <header class="flex items-end justify-between mb-6">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">// Outbound</p>
          <h1 class="font-bold text-5xl">{{ 'notifications.heading' | t }}</h1>
          <p class="text-sm font-mono text-[var(--text-muted)] mt-2">
            Every SMS the system has sent — automated and manual.
          </p>
        </div>
        <button class="btn flex items-center gap-2" (click)="runJob()" [disabled]="running()">
          @if (running()) { <mat-spinner diameter="14"></mat-spinner> }
          <mat-icon>play_arrow</mat-icon>
          <span>RUN EXPIRY JOB NOW</span>
        </button>
      </header>

      <!-- Summary -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-1 mb-1">
        @for (tile of summary(); track tile.label) {
          <div class="card card-padded">
            <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)]">{{ tile.label }}</p>
            <p class="font-semibold tracking-tight text-4xl mt-1">{{ tile.value }}</p>
          </div>
        }
      </div>

      <!-- Filters -->
      <div class="bg-white border border-[var(--border)] p-4 mb-1 flex flex-wrap gap-4">
        <mat-form-field appearance="outline" class="w-44">
          <mat-label>{{ "common.status" | t }}</mat-label>
          <mat-select [(ngModel)]="statusFilter" (selectionChange)="load()">
            <mat-option [value]="undefined">All</mat-option>
            <mat-option value="SENT">Sent</mat-option>
            <mat-option value="FAILED">Failed</mat-option>
            <mat-option value="QUEUED">Queued</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" class="w-56">
          <mat-label>Kind</mat-label>
          <mat-select [(ngModel)]="kindFilter" (selectionChange)="load()">
            <mat-option [value]="undefined">All</mat-option>
            <mat-option value="SUBSCRIPTION_EXPIRING">{{ 'notifications.kind.expiring' | t }}</mat-option>
            <mat-option value="SUBSCRIPTION_EXPIRED">Expired</mat-option>
            <mat-option value="MANUAL">Manual</mat-option>
            <mat-option value="WELCOME">Welcome</mat-option>
            <mat-option value="PAYMENT_FAILED">{{ 'notifications.kind.payment_failed' | t }}</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <div class="flex justify-center py-20"><mat-spinner diameter="40"></mat-spinner></div>
      } @else if (data(); as page) {
        @if (page.content.length === 0) {
          <div class="bg-white border border-[var(--border)] py-20 text-center">
            <mat-icon class="text-6xl text-[var(--text-muted)] opacity-40">sms</mat-icon>
            <p class="mt-4 font-semibold tracking-tight text-2xl">NO NOTIFICATIONS YET</p>
            <p class="text-sm text-[var(--text-muted)] mt-2 font-mono">
              Run the expiry job or send a manual SMS from a member's profile.
            </p>
          </div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ 'notifications.col.when' | t }}</th>
                <th>{{ 'notifications.col.kind' | t }}</th>
                <th>{{ 'notifications.col.recipient' | t }}</th>
                <th class="max-w-md">Body</th>
                <th>{{ "common.status" | t }}</th>
                <th>{{ 'notifications.col.provider' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (n of page.content; track n.id) {
                <tr>
                  <td class="font-mono text-xs">{{ formatDateTime(n.createdAt) }}</td>
                  <td>
                    <span class="pill" [ngClass]="kindClass(n.kind)">{{ kindLabel(n.kind) }}</span>
                  </td>
                  <td class="font-mono text-xs">{{ n.recipient }}</td>
                  <td class="text-xs max-w-md">
                    <p class="line-clamp-2">{{ n.body }}</p>
                  </td>
                  <td>
                    @if (n.status === 'SENT') {
                      <span class="pill pill-active flex items-center gap-1 w-fit">
                        <mat-icon class="text-base">check</mat-icon>SENT
                      </span>
                    } @else if (n.status === 'FAILED') {
                      <div>
                        <span class="pill pill-suspended flex items-center gap-1 w-fit">
                          <mat-icon class="text-base">close</mat-icon>FAILED
                        </span>
                        @if (n.errorMessage) {
                          <p class="text-[10px] text-[var(--accent)] mt-1 font-mono">{{ n.errorMessage }}</p>
                        }
                      </div>
                    } @else {
                      <span class="pill pill-inactive">QUEUED</span>
                    }
                  </td>
                  <td class="font-mono text-[10px] text-[var(--text-muted)]">{{ n.providerId || '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
          <mat-paginator [length]="page.totalElements" [pageSize]="page.size"
                         [pageIndex]="page.number" [pageSizeOptions]="[20,50,100]"
                         (page)="onPage($event)"
                         class="bg-white border-t-0 border border-[var(--border)]"></mat-paginator>
        }
      }
    </div>
  `,
})
export class NotificationsComponent implements OnInit {
  private api = inject(NotificationApi);
  private snack = inject(MatSnackBar);

  data = signal<Page<Notification> | null>(null);
  loading = signal(true);
  running = signal(false);
  pageIndex = signal(0);
  pageSize = signal(30);
  statusFilter?: NotificationStatus;
  kindFilter?: NotificationKind;

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.list({
      page: this.pageIndex(), size: this.pageSize(),
      status: this.statusFilter, kind: this.kindFilter,
    }).subscribe({
      next: p => { this.data.set(p); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex); this.pageSize.set(e.pageSize); this.load();
  }

  runJob(): void {
    this.running.set(true);
    this.api.runExpiryJob().subscribe({
      next: () => {
        this.running.set(false);
        this.snack.open('Expiry job complete. Refreshing...', 'OK', { duration: 2500 });
        this.load();
      },
      error: () => this.running.set(false),
    });
  }

  summary() {
    const all = this.data()?.content ?? [];
    return [
      { label: 'TOTAL THIS PAGE', value: String(all.length) },
      { label: 'SENT', value: String(all.filter(n => n.status === 'SENT').length) },
      { label: 'FAILED', value: String(all.filter(n => n.status === 'FAILED').length) },
      { label: 'EXPIRY WARNINGS', value: String(all.filter(n => n.kind === 'SUBSCRIPTION_EXPIRING').length) },
    ];
  }

  kindLabel(k: NotificationKind): string {
    return {
      SUBSCRIPTION_EXPIRING: 'EXPIRING',
      SUBSCRIPTION_EXPIRED: 'EXPIRED',
      PAYMENT_FAILED: 'PAYMENT FAIL',
      WELCOME: 'WELCOME',
      MANUAL: 'MANUAL',
      OTHER: 'OTHER',
    }[k];
  }

  kindClass(k: NotificationKind): string {
    return {
      SUBSCRIPTION_EXPIRING: 'pill-inactive',
      SUBSCRIPTION_EXPIRED: 'pill-suspended',
      PAYMENT_FAILED: 'pill-suspended',
      WELCOME: 'pill-active',
      MANUAL: 'pill-active',
      OTHER: 'pill-inactive',
    }[k];
  }

  formatDateTime(s: string): string {
    return new Date(s).toLocaleString();
  }
}
