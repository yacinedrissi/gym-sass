import { Component, Inject, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PlanApi, PlanWithStats } from '@core/services/plan.api';

interface PlanDialogData {
  /** When set, edit mode; null = create mode. */
  plan: PlanWithStats | null;
  /** Owner's currency, used as default for new plans. */
  defaultCurrency: string;
}

/**
 * Create / edit a {@link MembershipPlan}.
 *
 * <p>For new plans we POST to /plans which (server-side) also creates a
 * Stripe Product + Price if Stripe is configured. For edits we PUT, which
 * archives the old Stripe Price and creates a new one when the amount/
 * currency/interval changes (Stripe Prices are immutable so this is the
 * canonical flow per Stripe's docs).
 */
@Component({
  selector: 'plan-dialog',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatIconModule, MatProgressSpinnerModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.plan ? 'Edit plan' : 'New plan' }}</h2>
<form [formGroup]="form" (ngSubmit)="submit()">
        <mat-dialog-content>

      <!-- Identity -->
      <section class="dlg-section">
        <h3 class="dlg-section-title">Plan details</h3>

        <mat-form-field appearance="outline">
          <mat-label>Name</mat-label>
          <input matInput formControlName="name" required maxlength="100">
          <mat-hint>e.g. "Monthly Standard", "3 Months", "Annual Pro"</mat-hint>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Description (optional)</mat-label>
          <textarea matInput formControlName="description" rows="2" maxlength="500"></textarea>
        </mat-form-field>
      </section>

      <!-- Pricing -->
      <section class="dlg-section">
        <h3 class="dlg-section-title">Pricing</h3>

        <div class="dlg-grid">
          <mat-form-field appearance="outline">
            <mat-label>Price</mat-label>
            <input matInput type="number" formControlName="price" required min="0" step="0.01">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Currency</mat-label>
            <mat-select formControlName="currency" required>
              <mat-option value="MAD">MAD — Moroccan Dirham</mat-option>
              <mat-option value="USD">USD — US Dollar</mat-option>
              <mat-option value="EUR">EUR — Euro</mat-option>
              <mat-option value="GBP">GBP — British Pound</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Period length</mat-label>
            <input matInput type="number" formControlName="intervalCount" required min="1" max="365">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Period unit</mat-label>
            <mat-select formControlName="billingInterval" required>
              <mat-option value="DAY">Day(s)</mat-option>
              <mat-option value="WEEK">Week(s)</mat-option>
              <mat-option value="MONTH">Month(s)</mat-option>
              <mat-option value="YEAR">Year(s)</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="span-2">
            <mat-label>Free trial (days, optional)</mat-label>
            <input matInput type="number" formControlName="trialDays" min="0" max="365">
            <mat-hint>0 = no free trial. Only applies to Stripe-billed subscriptions.</mat-hint>
          </mat-form-field>
        </div>

        <!-- Live summary card -->
        <div class="summary-card">
          <p class="summary-label">Members will be billed</p>
          <p class="summary-amount">
            <span class="summary-price">{{ form.value.price || 0 }}</span>
            <span class="summary-currency">{{ form.value.currency }}</span>
          </p>
          <p class="summary-period">
            every {{ form.value.intervalCount || 1 }}
            {{ intervalLabel() }}
            @if ((form.value.trialDays || 0) > 0) {
              · {{ form.value.trialDays }}-day free trial
            }
          </p>
        </div>
      </section>

      @if (data.plan && data.plan.activeSubscriptions > 0) {
        <div class="warn-banner">
          <mat-icon>info</mat-icon>
          <div>
            <p class="warn-title">{{ data.plan.activeSubscriptions }} active subscriber(s) on this plan</p>
            <p class="warn-body">
              Their existing subscriptions keep working at the old price. New
              sign-ups (and Stripe renewals) will use the new price.
            </p>
          </div>
        </div>
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button type="button" mat-dialog-close class="btn">Cancel</button>
      <button type="submit" class="btn btn-primary btn-lg" [disabled]="form.invalid || saving()">
        @if (saving()) {
          <mat-spinner diameter="14"></mat-spinner>
          <span>Saving…</span>
        } @else {
          <mat-icon>check</mat-icon>
          <span>{{ data.plan ? 'Save changes' : 'Create plan' }}</span>
        }
      </button>
    </mat-dialog-actions>
    </form>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; height: 100%; background: var(--bg-elevated); color: var(--text); }
    .head-left { display: flex; align-items: center; gap: 14px; }
    .head-icon {
      width: 44px; height: 44px;
      border-radius: 12px;
      background: var(--accent-soft); color: var(--accent-text);
      display: flex; align-items: center; justify-content: center;
    }
    .head-icon mat-icon { font-size: 22px; height: 22px; width: 22px; }
    .dlg-sub { font-size: 13px; color: var(--text-muted); margin: 4px 0 0; }

    /* Live summary card */
    .summary-card {
      background: var(--accent-soft);
      border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
      border-radius: var(--radius-lg);
      padding: 18px;
      text-align: center;
      margin-top: 4px;
    }
    .summary-label { font-size: 11px; font-weight: 500; color: var(--accent-text);
                     text-transform: uppercase; letter-spacing: 0.05em; margin: 0; }
    .summary-amount { display: inline-flex; align-items: baseline; gap: 4px;
                      margin: 6px 0 4px; }
    .summary-price { font-size: 32px; font-weight: 700; color: var(--text);
                     letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    .summary-currency { font-size: 14px; color: var(--text-muted); font-weight: 500; }
    .summary-period { font-size: 13px; color: var(--text-muted); margin: 0; }

    .warn-banner {
      display: flex; gap: 12px; align-items: flex-start;
      padding: 14px 16px;
      background: color-mix(in srgb, var(--info) 10%, transparent);
      border: 1px solid color-mix(in srgb, var(--info) 25%, transparent);
      border-radius: var(--radius);
      color: var(--info);
    }
    .warn-banner mat-icon { font-size: 20px; height: 20px; width: 20px; flex-shrink: 0; margin-top: 2px; }
    .warn-title { font-size: 13px; font-weight: 600; color: var(--text); margin: 0; }
    .warn-body { font-size: 12px; color: var(--text-muted); margin: 4px 0 0; line-height: 1.4; }
  `],
})
export class PlanDialog {
  private fb = inject(FormBuilder);
  private api = inject(PlanApi);
  private ref = inject(MatDialogRef<PlanDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: [''],
    price: [0, [Validators.required, Validators.min(0)]],
    currency: ['MAD', Validators.required],
    intervalCount: [1, [Validators.required, Validators.min(1)]],
    billingInterval: ['MONTH' as 'DAY' | 'WEEK' | 'MONTH' | 'YEAR', Validators.required],
    trialDays: [0, [Validators.min(0), Validators.max(365)]],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: PlanDialogData) {
    if (data.plan) {
      this.form.patchValue({
        name: data.plan.name,
        description: data.plan.description ?? '',
        price: data.plan.price,
        currency: data.plan.currency,
        intervalCount: data.plan.intervalCount,
        billingInterval: data.plan.billingInterval,
        trialDays: data.plan.trialDays,
      });
    } else {
      this.form.patchValue({ currency: data.defaultCurrency });
    }
  }

  intervalLabel(): string {
    const n = this.form.value.intervalCount || 1;
    const unit = (this.form.value.billingInterval ?? 'MONTH').toLowerCase();
    return n === 1 ? unit : `${unit}s`;
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const body = {
      name: v.name,
      description: v.description || undefined,
      price: v.price,
      currency: v.currency,
      billingInterval: v.billingInterval,
      intervalCount: v.intervalCount,
      trialDays: v.trialDays,
    };

    const obs = this.data.plan
      ? this.api.update(this.data.plan.id, body)
      : this.api.create(body);

    obs.subscribe({
      next: () => {
        this.saving.set(false);
        this.snack.open(this.data.plan ? 'Plan updated.' : 'Plan created.',
                        'OK', { duration: 2000 });
        this.ref.close(true);
      },
      error: (err) => {
        this.saving.set(false);
        this.snack.open(err?.error?.detail || err?.error?.message || 'Could not save plan.',
                        'OK', { duration: 4000 });
      },
    });
  }
}
