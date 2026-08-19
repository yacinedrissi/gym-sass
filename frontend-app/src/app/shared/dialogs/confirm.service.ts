import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';
import { I18nService } from '@core/i18n/i18n.service';

/**
 * Convenience wrapper around opening {@link ConfirmDialogComponent}. Resolves
 * with `true` if the user confirmed, `false` otherwise.
 *
 * <p>Three preset shortcuts (.danger, .warn, .info) cover most cases. Use
 * .open() directly when you need the full data shape (e.g. with an inline
 * async action).
 *
 * <p>Default labels (Confirm/Cancel/Delete) are localized via the i18n
 * service so a French user sees "Supprimer/Annuler" without callers having
 * to translate them. Callers can still override with their own strings.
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
  private i18n = inject(I18nService);

  open(data: ConfirmDialogData): Promise<boolean> {
    // Backfill localized defaults *only* when the caller didn't pass one,
    // so explicit labels like "Delete plan" still win over generic ones.
    const filled: ConfirmDialogData = {
      ...data,
      cancelLabel: data.cancelLabel ?? this.i18n.t('confirm.cancel_default'),
      confirmLabel: data.confirmLabel ?? this.i18n.t('confirm.confirm_default'),
    };
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: filled,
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

  /** Red/destructive confirm — defaults to "Delete" / "Cancel" (localized). */
  danger(data: Omit<ConfirmDialogData, 'tone'>): Promise<boolean> {
    return this.open({
      tone: 'danger',
      confirmLabel: data.confirmLabel ?? this.i18n.t('confirm.delete_default'),
      ...data,
    });
  }

  /** Yellow warning confirm — for actions like Suspend, Cancel subscription. */
  warn(data: Omit<ConfirmDialogData, 'tone'>): Promise<boolean> {
    return this.open({
      tone: 'warning',
      confirmLabel: data.confirmLabel ?? this.i18n.t('common.continue'),
      ...data,
    });
  }

  /** Neutral confirm — for "are you sure" without scary visuals. */
  info(data: Omit<ConfirmDialogData, 'tone'>): Promise<boolean> {
    return this.open({
      tone: 'info',
      confirmLabel: data.confirmLabel ?? this.i18n.t('common.ok'),
      ...data,
    });
  }
}
