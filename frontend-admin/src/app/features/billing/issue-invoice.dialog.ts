import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PlatformBillingApi } from '@core/services/platform-billing.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Gym } from '@core/services/admin.api';

@Component({
  selector: 'issue-invoice-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule,
            MatFormFieldModule, MatInputModule, MatSelectModule,
            MatDatepickerModule, MatNativeDateModule,
            MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div style="background:var(--bg)">
      <header class="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
        <div>
          <h2 class="font-mono text-xl">PLATFORM INVOICE</h2>
        </div>
        <button mat-dialog-close class="text-[var(--text-faint)] hover:text-[var(--warning)]">
          <mat-icon>close</mat-icon>
        </button>
      </header>

      <form [formGroup]="form" (ngSubmit)="submit()">
        <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>Tenant (gym)</mat-label>
          <mat-select formControlName="gymId" required (selectionChange)="onGymChange($event.value)">
            @for (g of data.gyms; track g.id) {
              <mat-option [value]="g.id">{{ g.name }} — {{ g.status }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <div class="dlg-grid">
          <mat-form-field appearance="outline">
            <mat-label>Amount</mat-label>
            <input matInput type="number" formControlName="amount" step="0.01" min="0.01" required>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ "common.currency" | t }}</mat-label>
            <mat-select formControlName="currency" required>
              <mat-option value="USD">USD</mat-option>
              <mat-option value="EUR">EUR</mat-option>
              <mat-option value="MAD">MAD</mat-option>
              <mat-option value="GBP">GBP</mat-option>
            </mat-select>
          </mat-form-field>
        </div>

        <div class="dlg-grid">
          <mat-form-field appearance="outline">
            <mat-label>Period start</mat-label>
            <input matInput [matDatepicker]="ps" formControlName="periodStart" required>
            <mat-datepicker-toggle matIconSuffix [for]="ps"></mat-datepicker-toggle>
            <mat-datepicker #ps></mat-datepicker>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Period end</mat-label>
            <input matInput [matDatepicker]="pe" formControlName="periodEnd" required>
            <mat-datepicker-toggle matIconSuffix [for]="pe"></mat-datepicker-toggle>
            <mat-datepicker #pe></mat-datepicker>
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline">
          <mat-label>{{ "invoices.col.due" | t }}</mat-label>
          <input matInput [matDatepicker]="due" formControlName="dueAt" required>
          <mat-datepicker-toggle matIconSuffix [for]="due"></mat-datepicker-toggle>
          <mat-datepicker #due></mat-datepicker>
          <mat-hint>Auto-suspend kicks in 7 days after this date</mat-hint>
        </mat-form-field>

        <div class="flex justify-end gap-3 pt-2">
          <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
          <button type="submit" class="btn btn-primary flex items-center gap-2"
                  [disabled]="form.invalid || saving()">
            @if (saving()) { <mat-spinner diameter="14"></mat-spinner> }
            <span>ISSUE</span>
          </button>
        </div>
      </mat-dialog-content></form>
    </div>
  `,
})
export class IssueInvoiceDialog {
  private fb = inject(FormBuilder);
  private api = inject(PlatformBillingApi);
  private ref = inject(MatDialogRef<IssueInvoiceDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);

  form = this.fb.nonNullable.group({
    gymId: [this.data.preselectGymId ?? '', Validators.required],
    amount: [299, [Validators.required, Validators.min(0.01)]],
    currency: ['USD', Validators.required],
    periodStart: [this.firstOfMonth(), Validators.required],
    periodEnd: [this.lastOfMonth(), Validators.required],
    dueAt: [this.in14Days(), Validators.required],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: { gyms: Gym[]; preselectGymId?: string }) {
    if (data.preselectGymId) {
      const g = data.gyms.find(x => x.id === data.preselectGymId);
      if (g?.platformMonthlyFee) this.form.controls.amount.setValue(g.platformMonthlyFee);
      if (g?.currency) this.form.controls.currency.setValue(g.currency);
    }
  }

  onGymChange(id: string): void {
    const g = this.data.gyms.find(x => x.id === id);
    if (g?.platformMonthlyFee) this.form.controls.amount.setValue(g.platformMonthlyFee);
    if (g?.currency) this.form.controls.currency.setValue(g.currency);
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api.issue({
      gymId: v.gymId,
      amount: Number(v.amount),
      currency: v.currency,
      periodStart: this.toIso(v.periodStart),
      periodEnd: this.toIso(v.periodEnd),
      dueAt: this.toIso(v.dueAt),
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.snack.open('Invoice issued.', 'OK', { duration: 2500 });
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }

  private firstOfMonth(): Date {
    const d = new Date(); d.setDate(1); return d;
  }
  private lastOfMonth(): Date {
    const d = new Date(); d.setMonth(d.getMonth() + 1, 0); return d;
  }
  private in14Days(): Date {
    const d = new Date(); d.setDate(d.getDate() + 14); return d;
  }
  private toIso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
