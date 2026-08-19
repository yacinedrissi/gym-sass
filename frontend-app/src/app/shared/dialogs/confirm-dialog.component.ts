import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable, firstValueFrom, of } from 'rxjs';
import { TranslatePipe } from '@core/i18n/translate.pipe';

export type ConfirmTone = 'danger' | 'warning' | 'info';

export interface ConfirmDialogData {
  /** Big bold question/title — usually starts with the verb (e.g. "Delete plan?") */
  title: string;
  /** Optional explanation under the title — what the consequences are */
  message?: string;
  /** Bold name of the thing being acted on (e.g. "Iron Forge — Annual Pro").
   *  Rendered separately so it's prominent. Optional. */
  itemName?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Affects icon, title color, and primary-button class. Default: 'danger'. */
  tone?: ConfirmTone;
  /** When set, requires the user to type this exact string before the
   *  confirm button enables. Use for nuclear actions like "delete gym". */
  typeToConfirm?: string;
  /** When set, the confirm button shows a spinner and runs this observable;
   *  the dialog only closes on success. The function receives no args.
   *  Use this when the action might fail (network) and you want the dialog
   *  to stay open with an inline error. */
  action?: () => Observable<unknown>;
}

/**
 * Replacement for {@code window.confirm()}. Reasons we use this:
 *   - Looks consistent with the rest of the app (browser confirm is unstyled
 *     and looks foreign)
 *   - Supports rich content (item name highlighted, multi-line messages)
 *   - Optional "type to confirm" gate for nuclear actions
 *   - Optional inline async action with loading + error state
 *
 * Open it via the {@link ConfirmService} for a one-line API rather than
 * importing this class directly:
 *   {@code if (await confirm.danger({...})) { ... }}
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="confirm-wrap" [attr.data-tone]="data.tone || 'danger'">
      <div class="confirm-icon">
        <mat-icon>{{ icon() }}</mat-icon>
      </div>

      <div class="confirm-body">
        <h2 class="confirm-title">{{ data.title }}</h2>

        @if (data.itemName) {
          <p class="confirm-itemname">{{ data.itemName }}</p>
        }

        @if (data.message) {
          <p class="confirm-message">{{ data.message }}</p>
        }

        @if (data.typeToConfirm) {
          <label class="confirm-typebox">
            <span [innerHTML]="'confirm.type_to_confirm.html' | t:{value: data.typeToConfirm}"></span>
            <input type="text"
                   [value]="typedValue()"
                   (input)="onType($event)"
                   class="confirm-input"
                   autocomplete="off"
                   spellcheck="false">
          </label>
        }

        @if (errorMessage()) {
          <div class="confirm-error">
            <mat-icon>error_outline</mat-icon>
            <span>{{ errorMessage() }}</span>
          </div>
        }
      </div>

      <div class="confirm-footer">
        <button type="button" class="btn" (click)="cancel()" [disabled]="loading()">
          {{ data.cancelLabel || ('confirm.cancel' | t) }}
        </button>
        <button type="button"
                [class]="confirmButtonClass()"
                (click)="confirm()"
                [disabled]="loading() || !canConfirm()">
          @if (loading()) {
            <mat-spinner diameter="14"></mat-spinner>
          }
          <span>{{ data.confirmLabel || ('confirm.confirm' | t) }}</span>
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .confirm-wrap {
      display: flex;
      flex-direction: column;
      gap: 0;
      background: var(--bg-elevated);
      color: var(--text);
      width: 100%;
      max-width: 440px;
      /* Cap the height so a long message doesn't overflow the viewport.
         Internal scroll on .confirm-body keeps the footer always visible. */
      max-height: min(560px, 100dvh - 32px);
    }

    /* Tone-aware icon block at the top */
    .confirm-icon {
      width: 56px; height: 56px;
      border-radius: 14px;
      display: flex; align-items: center; justify-content: center;
      margin: 28px auto 16px;
      flex-shrink: 0;
    }
    .confirm-icon mat-icon { font-size: 28px; height: 28px; width: 28px; }

    [data-tone="danger"] .confirm-icon {
      background: color-mix(in srgb, var(--danger) 14%, transparent);
      color: var(--danger);
    }
    [data-tone="warning"] .confirm-icon {
      background: color-mix(in srgb, var(--warning) 14%, transparent);
      color: var(--warning);
    }
    [data-tone="info"] .confirm-icon {
      background: var(--accent-soft);
      color: var(--accent-text);
    }

    .confirm-body {
      padding: 0 28px 24px;
      text-align: center;
      display: flex; flex-direction: column; gap: 8px;
      /* When content is tall (very long message + type-to-confirm + error),
         scroll inside this box. The footer below stays pinned. */
      overflow-y: auto;
      flex: 1 1 auto;
    }
    .confirm-title {
      font-size: 18px; font-weight: 700; color: var(--text);
      margin: 0;
      letter-spacing: -0.01em;
      line-height: 1.3;
    }
    .confirm-itemname {
      font-size: 14px; font-weight: 600; color: var(--text);
      background: var(--bg-subtle);
      border-radius: var(--radius);
      padding: 10px 14px;
      margin: 8px 0 0;
      word-break: break-word;
    }
    .confirm-message {
      font-size: 13px; color: var(--text-muted);
      margin: 0;
      line-height: 1.5;
    }

    /* Type-to-confirm box */
    .confirm-typebox {
      display: flex; flex-direction: column; gap: 6px;
      text-align: start;
      margin-top: 12px;
      font-size: 13px; color: var(--text-muted);
    }
    .confirm-typebox code {
      font-weight: 600;
      color: var(--text);
      background: var(--bg-subtle);
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 12px;
    }
    .confirm-input {
      padding: 10px 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg-elevated);
      color: var(--text);
      font-family: var(--font-mono, monospace);
      font-size: 13px;
      width: 100%;
      transition: border-color 0.15s;
    }
    .confirm-input:focus {
      outline: none;
      border-color: var(--accent);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent);
    }

    /* Inline error */
    .confirm-error {
      display: flex; align-items: center; gap: 8px;
      padding: 10px 12px;
      background: color-mix(in srgb, var(--danger) 10%, transparent);
      color: var(--danger);
      border-radius: var(--radius);
      font-size: 13px;
      text-align: start;
      margin-top: 12px;
    }
    .confirm-error mat-icon { font-size: 18px; height: 18px; width: 18px; flex-shrink: 0; }

    /* Footer with tinted background */
    .confirm-footer {
      display: flex;
      gap: 8px;
      padding: 14px 28px;
      background: var(--bg-subtle);
      border-top: 1px solid var(--border);
    }
    .confirm-footer .btn { flex: 1; justify-content: center; }
    @media (max-width: 480px) {
      .confirm-footer { padding: 14px 20px; }
    }
  `],
})
export class ConfirmDialogComponent {
  private ref = inject(MatDialogRef<ConfirmDialogComponent, boolean>);

  loading = signal(false);
  errorMessage = signal<string | null>(null);
  typedValue = signal('');

  constructor(@Inject(MAT_DIALOG_DATA) public data: ConfirmDialogData) {}

  icon(): string {
    switch (this.data.tone) {
      case 'warning': return 'warning_amber';
      case 'info': return 'info_outline';
      default: return 'delete_outline';
    }
  }

  confirmButtonClass(): string {
    return this.data.tone === 'info' ? 'btn btn-primary' : 'btn btn-danger';
  }

  canConfirm(): boolean {
    if (!this.data.typeToConfirm) return true;
    return this.typedValue().trim() === this.data.typeToConfirm.trim();
  }

  onType(e: Event): void {
    this.typedValue.set((e.target as HTMLInputElement).value);
  }

  cancel(): void { this.ref.close(false); }

  async confirm(): Promise<void> {
    if (!this.canConfirm()) return;

    // Simple confirm without async action — close with true
    if (!this.data.action) { this.ref.close(true); return; }

    // Async action: run it inline, only close on success
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      await firstValueFrom(this.data.action());
      this.loading.set(false);
      this.ref.close(true);
    } catch (err: any) {
      this.loading.set(false);
      this.errorMessage.set(
        err?.error?.detail || err?.error?.message || err?.message || 'Action failed. Please try again.',
      );
    }
  }
}
