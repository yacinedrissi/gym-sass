import { Component, Inject, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MemberApi } from '@core/services/member.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PlanApi } from '@core/services/plan.api';
import { Member, MembershipPlan } from '@core/models/models';

@Component({
  selector: 'subscribe-member-dialog',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatDatepickerModule, MatNativeDateModule, MatIconModule,
    MatProgressSpinnerModule, MatCheckboxModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ 'subscribe.title' | t }}</h2>
<form [formGroup]="form" (ngSubmit)="submit()">
        <mat-dialog-content>

      <section class="dlg-section">
        <h3 class="dlg-section-title">{{ 'subscribe.pick_plan' | t }}</h3>
        <div class="plan-grid">
          @for (p of plans(); track p.id) {
            <button type="button" class="plan-card"
                    [class.plan-card-active]="form.value.planId === p.id"
                    (click)="selectPlan(p.id)">
              <div class="plan-card-top">
                <p class="plan-card-title">{{ p.name }}</p>
                <p class="plan-card-meta">{{ formatInterval(p) }}</p>
              </div>
              <div class="plan-card-bottom">
                <span class="plan-card-price">{{ p.price }}</span>
                <span class="plan-card-currency">{{ p.currency }}</span>
              </div>
              @if (form.value.planId === p.id) {
                <span class="plan-card-check">
                  <mat-icon>check</mat-icon>
                </span>
              }
            </button>
          }
        </div>
      </section>

      <section class="dlg-section">
        <h3 class="dlg-section-title">When does it start?</h3>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'common.start_date' | t }}</mat-label>
          <input matInput [matDatepicker]="dp" formControlName="startDate">
          <mat-datepicker-toggle matIconSuffix [for]="dp"></mat-datepicker-toggle>
          <mat-datepicker #dp></mat-datepicker>
          <mat-hint>Subscription will end on {{ projectedEnd() || '—' }}</mat-hint>
        </mat-form-field>
      </section>

      @if (selectedPlan()) {
        <section class="dlg-section">
          <h3 class="dlg-section-title">{{ 'subscribe.payment' | t }}</h3>
          <div class="payment-row">
            <label class="payment-toggle">
              <mat-checkbox formControlName="paid"></mat-checkbox>
              <div>
                <p class="payment-toggle-title">{{ 'common.mark_paid_now' | t }}</p>
                <p class="payment-toggle-sub">
                  @if (form.value.paid) {
                    Total to charge: <strong>{{ selectedPlan()?.price }} {{ selectedPlan()?.currency }}</strong>
                  } @else {
                    Invoice will be created with status OPEN.
                  }
                </p>
              </div>
            </label>
            @if (form.value.paid) {
              <mat-form-field appearance="outline">
                <mat-label>{{ 'common.payment_method' | t }}</mat-label>
                <mat-select formControlName="paymentMethod">
                  <mat-option value="CASH">Cash</mat-option>
                  <mat-option value="CARD">Card</mat-option>
                  <mat-option value="BANK_TRANSFER">{{ 'payment.method.BANK_TRANSFER' | t }}</mat-option>
                  <mat-option value="OTHER">Other</mat-option>
                </mat-select>
              </mat-form-field>
            }
          </div>
        </section>
      }
        </mat-dialog-content>
          <mat-dialog-actions align="end">
      <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
      <button type="button" class="btn btn-primary btn-lg" (click)="submit()" [disabled]="form.invalid || saving()">
        @if (saving()) {
          <mat-spinner diameter="16"></mat-spinner><span>Saving…</span>
        } @else {
          <mat-icon>check</mat-icon><span>Assign & invoice</span>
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

    .plan-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
      gap: 10px;
    }
    .plan-card {
      position: relative;
      display: flex; flex-direction: column; justify-content: space-between;
      gap: 12px;
      padding: 14px;
      min-height: 100px;
      background: var(--bg-elevated);
      border: 2px solid var(--border);
      border-radius: var(--radius-lg);
      cursor: pointer;
      text-align: start;
      font-family: inherit;
      transition: all 0.15s ease;
    }
    .plan-card:hover {
      border-color: var(--border-strong);
      transform: translateY(-1px);
      box-shadow: var(--shadow-sm);
    }
    .plan-card-active {
      border-color: var(--accent);
      background: var(--accent-soft);
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 15%, transparent);
      transform: none;
    }
    .plan-card-title {
      font-size: 14px; font-weight: 600; color: var(--text); margin: 0; line-height: 1.3;
    }
    .plan-card-meta {
      font-size: 12px; color: var(--text-muted); margin: 2px 0 0;
    }
    .plan-card-bottom { display: flex; align-items: baseline; gap: 4px; }
    .plan-card-price {
      font-size: 22px; font-weight: 700; color: var(--text);
      letter-spacing: -0.02em; font-variant-numeric: tabular-nums;
    }
    .plan-card-currency { font-size: 12px; color: var(--text-muted); font-weight: 500; }
    .plan-card-check {
      position: absolute; top: 10px; inset-inline-end: 10px;
      width: 22px; height: 22px;
      border-radius: 50%;
      background: var(--accent); color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
    }
    .plan-card-check mat-icon { font-size: 14px; height: 14px; width: 14px; }

    .payment-row {
      display: flex; flex-direction: column;
      gap: 14px;
      padding: 16px;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
    }
    .payment-toggle { display: flex; align-items: flex-start; gap: 12px; cursor: pointer; }
    .payment-toggle-title { font-size: 14px; font-weight: 600; color: var(--text); margin: 0; }
    .payment-toggle-sub { font-size: 12px; color: var(--text-muted); margin: 4px 0 0; line-height: 1.4; }
    .payment-toggle-sub strong { color: var(--text); font-weight: 600; }
  `],
})
export class SubscribeMemberDialog implements OnInit {
  private fb = inject(FormBuilder);
  private memberApi = inject(MemberApi);
  private planApi = inject(PlanApi);
  private ref = inject(MatDialogRef<SubscribeMemberDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);
  plans = signal<MembershipPlan[]>([]);

  form = this.fb.nonNullable.group({
    planId: ['', Validators.required],
    startDate: [new Date() as Date | null],
    paid: [false],
    paymentMethod: ['CASH'],
  });

  selectedPlan = computed(() => {
    const id = this.form.controls.planId.value;
    return id ? this.plans().find(p => p.id === id) ?? null : null;
  });

  /** Pre-shows the user when their subscription will end so they don't have
   *  to do mental math. */
  projectedEnd = computed(() => {
    const p = this.selectedPlan();
    const start = this.form.controls.startDate.value;
    if (!p || !start) return null;
    const d = new Date(start);
    const n = p.intervalCount;
    switch (p.billingInterval) {
      case 'DAY': d.setDate(d.getDate() + n); break;
      case 'WEEK': d.setDate(d.getDate() + 7 * n); break;
      case 'MONTH': d.setMonth(d.getMonth() + n); break;
      case 'YEAR': d.setFullYear(d.getFullYear() + n); break;
    }
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: { member: Member }) {}

  ngOnInit(): void {
    this.planApi.list(true).subscribe(p => this.plans.set(p));
  }

  selectPlan(id: string): void {
    this.form.patchValue({ planId: id });
    this.plans.update(v => [...v]);
  }

  formatInterval(p: MembershipPlan): string {
    const n = p.intervalCount;
    const unit = (p.billingInterval ?? 'MONTH').toLowerCase();
    return n === 1 ? `1 ${unit}` : `${n} ${unit}s`;
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.memberApi.subscribe(this.data.member.id, {
      planId: v.planId,
      startDate: v.startDate ? toIso(v.startDate) : undefined,
      paid: !!v.paid,
      paymentMethod: v.paid ? (v.paymentMethod as any) : undefined,
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.snack.open('Plan assigned and invoice created.', 'OK', { duration: 2500 });
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }
}

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
