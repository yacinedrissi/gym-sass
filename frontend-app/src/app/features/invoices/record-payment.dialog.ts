import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { InvoiceApi } from '@core/services/invoice.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Invoice, PaymentMethod } from '@core/models/models';

@Component({
  selector: 'record-payment-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule,
            MatFormFieldModule, MatInputModule, MatSelectModule,
            MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="bg-[var(--bg-elevated)]">
      <h2 mat-dialog-title>{{ 'record_payment.title' | t }}</h2>

      <div class="px-6 pt-5 pb-2 grid grid-cols-3 gap-4 text-sm">
        <div>
          <p class="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Invoice</p>
          <p class="font-mono font-semibold">{{ data.invoice.invoiceNumber }}</p>
        </div>
        <div>
          <p class="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Total</p>
          <p class="font-mono">{{ formatMoney(data.invoice.total) }}</p>
        </div>
        <div>
          <p class="text-[10px] font-mono uppercase tracking-widest text-[var(--accent)]">Balance</p>
          <p class="font-mono font-semibold text-[var(--accent)]">{{ formatMoney(balance) }}</p>
        </div>
      </div>

      <form [formGroup]="form" (ngSubmit)="submit()" class="p-6 pt-3 space-y-2">
        <mat-form-field appearance="outline">
          <mat-label>Amount</mat-label>
          <input matInput type="number" formControlName="amount" step="0.01" min="0.01" required>
          <span matTextSuffix class="text-[var(--text-muted)] font-mono text-sm">{{ data.invoice.currency }}</span>
          <mat-hint>Max: {{ formatMoney(balance) }}</mat-hint>
          @if (form.controls.amount.hasError('max')) {
            <mat-error>Amount cannot exceed the remaining balance.</mat-error>
          }
        </mat-form-field>

        <button type="button" class="text-xs font-mono uppercase tracking-widest text-[var(--accent)] hover:text-[var(--text)] mb-2"
                (click)="payInFull()">
          Pay full balance ({{ formatMoney(balance) }})
        </button>

        <mat-form-field appearance="outline">
          <mat-label>{{ "invoices.payment_method" | t }}</mat-label>
          <mat-select formControlName="method" required>
            <mat-option value="CASH">Cash</mat-option>
            <mat-option value="BANK_TRANSFER">{{ 'payment.method.BANK_TRANSFER' | t }}</mat-option>
            <mat-option value="CARD">Card</mat-option>
            <mat-option value="CHECK">Check</mat-option>
            <mat-option value="OTHER">Other</mat-option>
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Reference (optional)</mat-label>
          <input matInput formControlName="reference" placeholder="Transaction ID, check #, etc.">
        </mat-form-field>

        <div class="flex justify-end gap-3 pt-2">
          <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
          <button type="submit" class="btn btn-primary flex items-center gap-2"
                  [disabled]="form.invalid || saving()">
            @if (saving()) { <mat-spinner diameter="16"></mat-spinner> }
            <span>{{ 'record_payment.title' | t }}</span>
          </button>
        </div>
      </form>
    </div>
  `,
})
export class RecordPaymentDialog {
  private fb = inject(FormBuilder);
  private api = inject(InvoiceApi);
  private ref = inject(MatDialogRef<RecordPaymentDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);
  balance: number;

  form = this.fb.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    method: ['CASH' as PaymentMethod, Validators.required],
    reference: [''],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: { invoice: Invoice }) {
    this.balance = Math.round((data.invoice.total - data.invoice.amountPaid) * 100) / 100;
    this.form.controls.amount.setValue(this.balance);
    this.form.controls.amount.addValidators(Validators.max(this.balance));
    this.form.controls.amount.updateValueAndValidity();
  }

  payInFull(): void {
    this.form.controls.amount.setValue(this.balance);
  }

  formatMoney(v: number): string {
    return v.toFixed(2) + ' ' + this.data.invoice.currency;
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api.recordPayment(this.data.invoice.id, {
      amount: Number(v.amount),
      method: v.method,
      reference: v.reference || undefined,
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.snack.open('Payment recorded.', 'OK', { duration: 2500 });
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }
}
