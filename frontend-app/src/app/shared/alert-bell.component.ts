import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AlertsApi, AlertItem, AlertSeverity } from '@core/services/alerts.api';
import { I18nService } from '@core/i18n/i18n.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

/**
 * Bell icon with unread badge + dropdown of recent alerts.
 *
 * <p>Polls the unread count every 60 seconds. The full alert list is fetched
 * lazily when the dropdown opens — keeps idle bandwidth low.
 *
 * <p>Drop into the topbar like {@code <app-alert-bell></app-alert-bell>}.
 */
@Component({
  selector: 'app-alert-bell',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatMenuModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <button
      [matMenuTriggerFor]="menu"
      (menuOpened)="onOpen()"
      class="bell-btn"
      [attr.aria-label]="'alerts.title' | t">
      <mat-icon>notifications</mat-icon>
      @if (unread() > 0) {
        <span class="bell-badge">{{ unread() > 99 ? '99+' : unread() }}</span>
      }
    </button>

    <mat-menu #menu="matMenu" xPosition="before" class="alert-menu" [overlapTrigger]="false">
      <div class="alert-panel" (click)="$event.stopPropagation()">

        <header class="alert-header">
          <p class="alert-title">{{ 'alerts.title' | t }}</p>
          @if (unread() > 0) {
            <button class="alert-mark-all" (click)="markAllRead()">
              {{ 'alerts.mark_all_read' | t }}
            </button>
          }
        </header>

        @if (loading()) {
          <div class="alert-loading"><mat-spinner diameter="24"></mat-spinner></div>
        } @else if (items().length === 0) {
          <div class="alert-empty">
            <mat-icon>check_circle</mat-icon>
            <p>{{ 'alerts.empty' | t }}</p>
          </div>
        } @else {
          <div class="alert-list">
            @for (a of items(); track a.id) {
              <button class="alert-row"
                      [class.alert-row-unread]="!a.readAt"
                      (click)="onClickAlert(a)">
                <div class="alert-row-icon" [attr.data-severity]="a.severity">
                  <mat-icon>{{ severityIcon(a.severity) }}</mat-icon>
                </div>
                <div class="alert-row-body">
                  <p class="alert-row-title">{{ a.title }}</p>
                  <p class="alert-row-msg">{{ a.message }}</p>
                  <p class="alert-row-time">{{ formatTime(a.createdAt) }}</p>
                </div>
                @if (!a.readAt) { <span class="alert-row-dot"></span> }
              </button>
            }
          </div>
        }

      </div>
    </mat-menu>
  `,
  styles: [`
    .bell-btn {
      position: relative;
      width: 40px; height: 40px;
      border-radius: var(--radius);
      background: transparent;
      border: 1px solid transparent;
      color: var(--text-muted);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s;
    }
    .bell-btn:hover {
      background: var(--bg-hover);
      color: var(--text);
    }
    .bell-btn mat-icon { font-size: 20px; height: 20px; width: 20px; }

    .bell-badge {
      position: absolute;
      top: 4px;
      inset-inline-end: 4px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--danger);
      color: white;
      font-size: 10px;
      font-weight: 600;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 0 0 2px var(--bg-elevated);
    }

    .alert-panel {
      width: 380px;
      max-width: calc(100vw - 32px);
      max-height: 480px;
      display: flex; flex-direction: column;
    }

    .alert-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 14px 16px;
      border-bottom: 1px solid var(--border);
    }
    .alert-title { font-size: 14px; font-weight: 600; color: var(--text); margin: 0; }
    .alert-mark-all {
      font-size: 12px; font-weight: 500;
      color: var(--accent-text);
      background: transparent; border: none; cursor: pointer;
      font-family: inherit;
    }
    .alert-mark-all:hover { text-decoration: underline; }

    .alert-loading { display: flex; justify-content: center; padding: 32px 0; }

    .alert-empty {
      display: flex; flex-direction: column; align-items: center;
      gap: 8px; padding: 32px 24px; color: var(--text-muted);
    }
    .alert-empty mat-icon {
      font-size: 32px; height: 32px; width: 32px;
      color: var(--success); opacity: 0.6;
    }
    .alert-empty p { margin: 0; font-size: 13px; }

    .alert-list { overflow-y: auto; }

    .alert-row {
      width: 100%;
      display: flex; gap: 10px; align-items: flex-start;
      padding: 12px 16px;
      background: transparent;
      border: none;
      border-bottom: 1px solid var(--border);
      cursor: pointer;
      text-align: start;
      font-family: inherit;
      transition: background 0.1s;
    }
    .alert-row:last-child { border-bottom: none; }
    .alert-row:hover { background: var(--bg-hover); }
    .alert-row-unread { background: color-mix(in srgb, var(--accent) 5%, transparent); }

    .alert-row-icon {
      width: 32px; height: 32px;
      border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      background: var(--bg-subtle);
      color: var(--text-muted);
    }
    .alert-row-icon[data-severity="WARNING"] {
      background: color-mix(in srgb, var(--warning) 15%, transparent);
      color: var(--warning);
    }
    .alert-row-icon[data-severity="ERROR"] {
      background: color-mix(in srgb, var(--danger) 15%, transparent);
      color: var(--danger);
    }
    .alert-row-icon[data-severity="SUCCESS"] {
      background: color-mix(in srgb, var(--success) 15%, transparent);
      color: var(--success);
    }
    .alert-row-icon[data-severity="INFO"] {
      background: color-mix(in srgb, var(--info) 15%, transparent);
      color: var(--info);
    }
    .alert-row-icon mat-icon { font-size: 18px; height: 18px; width: 18px; }

    .alert-row-body { flex: 1; min-width: 0; }
    .alert-row-title {
      font-size: 13px; font-weight: 600; color: var(--text);
      margin: 0;
    }
    .alert-row-msg {
      font-size: 12px; color: var(--text-muted);
      margin: 2px 0 0;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .alert-row-time {
      font-size: 11px; color: var(--text-faint);
      margin: 4px 0 0;
    }

    .alert-row-dot {
      width: 8px; height: 8px;
      border-radius: 50%;
      background: var(--accent);
      flex-shrink: 0;
      margin-top: 12px;
    }
  `],
})
export class AlertBellComponent implements OnInit, OnDestroy {
  private api = inject(AlertsApi);
  private router = inject(Router);
  private i18n = inject(I18nService);

  unread = signal(0);
  items = signal<AlertItem[]>([]);
  loading = signal(false);

  private pollTimer: any;

  ngOnInit(): void {
    this.refreshCount();
    // Poll every 60 seconds. Cheap endpoint (single COUNT query).
    this.pollTimer = setInterval(() => this.refreshCount(), 60_000);
  }

  ngOnDestroy(): void {
    clearInterval(this.pollTimer);
  }

  private refreshCount(): void {
    this.api.unreadCount().subscribe({
      next: r => this.unread.set(r.count),
      error: () => {},
    });
  }

  onOpen(): void {
    this.loading.set(true);
    this.api.list(0, 20).subscribe({
      next: feed => {
        this.items.set(feed.items);
        this.unread.set(feed.unreadCount);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onClickAlert(a: AlertItem): void {
    if (!a.readAt) {
      this.api.markRead(a.id).subscribe(() => {
        this.unread.update(n => Math.max(0, n - 1));
      });
    }
    if (a.linkPath) {
      this.router.navigateByUrl(a.linkPath);
    }
  }

  markAllRead(): void {
    this.api.markAllRead().subscribe(() => {
      this.unread.set(0);
      this.items.update(arr => arr.map(a => ({ ...a, readAt: a.readAt ?? new Date().toISOString() })));
    });
  }

  severityIcon(s: AlertSeverity): string {
    return ({
      INFO: 'info',
      WARNING: 'warning',
      ERROR: 'error',
      SUCCESS: 'check_circle',
    } as any)[s] ?? 'notifications';
  }

  formatTime(iso: string): string {
    const date = new Date(iso);
    const now = Date.now();
    const diff = now - date.getTime();
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min} min ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    return date.toLocaleDateString(this.i18n.lang(), { month: 'short', day: 'numeric' });
  }
}
