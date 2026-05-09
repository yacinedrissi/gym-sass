import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

/**
 * Convenience wrapper around opening {@link ConfirmDialogComponent}. Resolves
 * with `true` if the user confirmed, `false` otherwise.
 *
 * <p>Three preset shortcuts (.danger, .warn, .info) cover most cases. Use
 * .open() directly when you need the full data shape (e.g. with an inline
 * async action).
 *
 * <pre>
 *   if (await this.confirm.danger({ title: 'Delete plan?', itemName: plan.name })) {
 *     this.api.delete(plan.id).subscribe();
 *   }
 * </pre>
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private dialog = inject(MatDialog);

  open(data: ConfirmDialogData): Promise<boolean> {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data,
      // Width is driven by CSS (.confirm-dialog-panel rules in global.css)
      // so we can react to viewport size. Material's `width` here is just
      // the upper bound; the !important rules in CSS take over on mobile.
      width: '440px',
      maxWidth: '95vw',
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      panelClass: 'confirm-dialog-panel',
    });
    return firstValueFrom(ref.afterClosed()).then(v => !!v);
  }

  /** Red/destructive confirm — defaults to "Delete" / "Cancel". */
  danger(data: Omit<ConfirmDialogData, 'tone'>): Promise<boolean> {
    return this.open({ tone: 'danger', confirmLabel: 'Delete', ...data });
  }

  /** Yellow warning confirm — for actions like Suspend, Cancel subscription, etc. */
  warn(data: Omit<ConfirmDialogData, 'tone'>): Promise<boolean> {
    return this.open({ tone: 'warning', confirmLabel: 'Continue', ...data });
  }

  /** Neutral confirm — for "are you sure" without scary visuals. */
  info(data: Omit<ConfirmDialogData, 'tone'>): Promise<boolean> {
    return this.open({ tone: 'info', confirmLabel: 'OK', ...data });
  }
}
