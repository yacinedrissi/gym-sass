import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { MembershipPlan } from '@core/models/models';
import { MemberApi } from '@core/services/member.api';
import { PlanApi } from '@core/services/plan.api';

/**
 * "Add member" dialog with a friendlier UX:
 *   - Two real visual sections (Identity + Plan) with icon, title, subtitle.
 *   - Plan picker as tappable cards instead of a dropdown — the price + period
 *     are visible at a glance and selection is one tap.
 *   - Mark-as-paid is a checkbox that lights up the row when active so it's
 *     obvious what state the form is in.
 *   - The primary action sits at the bottom-right of a tinted footer; the
 *     contrast against the body makes it impossible to miss.
 *
 * Address & emergency contact are intentionally hidden behind a "More details"
 * disclosure — most signups skip them and the field-wall feel was the main
 * complaint.
 */
@Component({
  selector: 'create-member-dialog',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatDatepickerModule, MatNativeDateModule, MatIconModule,
    MatProgressSpinnerModule, MatCheckboxModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ "members.dialog.new_member" | t }}</h2>
<form [formGroup]="form" (ngSubmit)="submit()">
        <mat-dialog-content>

      <!-- ============================================================
           SECTION 1 · Personal info
      ============================================================ -->
      <section class="dlg-section">
        <div class="section-head">
          <div class="section-icon section-icon-blue">
            <mat-icon>badge</mat-icon>
          </div>
          <div>
            <h3 class="dlg-section-title">{{ 'create_member.section.personal' | t }}</h3>
            <p class="dlg-section-sub">Required to create the membership card.</p>
          </div>
        </div>

        <div class="dlg-grid">
          <mat-form-field appearance="outline">
            <mat-label>{{ "common.first_name" | t }}</mat-label>
            <input matInput formControlName="firstName" required autocomplete="given-name">
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ "common.last_name" | t }}</mat-label>
            <input matInput formControlName="lastName" required autocomplete="family-name">
          </mat-form-field>

          <mat-form-field appearance="outline" class="span-2">
            <mat-label>Email (optional)</mat-label>
            <mat-icon matIconPrefix>mail_outline</mat-icon>
            <input matInput type="email" formControlName="email" autocomplete="email">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ "common.phone" | t }}</mat-label>
            <mat-icon matIconPrefix>phone</mat-icon>
            <input matInput formControlName="phone" autocomplete="tel">
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'create_member.dob' | t }}</mat-label>
            <input matInput [matDatepicker]="dob" formControlName="dateOfBirth">
            <mat-datepicker-toggle matIconSuffix [for]="dob"></mat-datepicker-toggle>
            <mat-datepicker #dob></mat-datepicker>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Gender</mat-label>
            <mat-select formControlName="gender">
              <mat-option value="">—</mat-option>
              <mat-option value="MALE">Male</mat-option>
              <mat-option value="FEMALE">Female</mat-option>
              <mat-option value="OTHER">Other</mat-option>
              <mat-option value="PREFER_NOT_TO_SAY">{{ 'create_member.gender.prefer_not' | t }}</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'create_member.joined' | t }}</mat-label>
            <input matInput [matDatepicker]="join" formControlName="joinedAt">
            <mat-datepicker-toggle matIconSuffix [for]="join"></mat-datepicker-toggle>
            <mat-datepicker #join></mat-datepicker>
          </mat-form-field>
        </div>

        <!-- Disclosure: address + emergency -->
        <button type="button" class="more-toggle" (click)="showMore.set(!showMore())">
          <mat-icon>{{ showMore() ? 'expand_less' : 'expand_more' }}</mat-icon>
          <span>{{ showMore() ? 'Hide' : 'Add' }} address & emergency contact</span>
        </button>

        @if (showMore()) {
          <div class="dlg-grid more-fields">
            <mat-form-field appearance="outline" class="span-2">
              <mat-label>{{ "settings.gym.address" | t }}</mat-label>
              <input matInput formControlName="address" autocomplete="street-address">
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'create_member.emergency_name' | t }}</mat-label>
              <input matInput formControlName="emergencyContactName">
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'create_member.emergency_phone' | t }}</mat-label>
              <input matInput formControlName="emergencyContactPhone">
            </mat-form-field>
          </div>
        }
      </section>

      <!-- ============================================================
           SECTION 2 · Membership plan
      ============================================================ -->
      <section class="dlg-section">
        <div class="section-head">
          <div class="section-icon section-icon-accent">
            <mat-icon>card_membership</mat-icon>
          </div>
          <div>
            <h3 class="dlg-section-title">{{ 'create_member.choose_plan' | t }}</h3>
            <p class="dlg-section-sub">Optional — skip to add the member without a subscription.</p>
          </div>
        </div>

        <!-- Plan cards: tap to select, visible price + period -->
        <div class="plan-grid">
          <button type="button" class="plan-card plan-card-skip"
                  [class.plan-card-active]="!form.value.planId"
                  (click)="selectPlan(null)">
            <mat-icon>schedule</mat-icon>
            <div>
              <p class="plan-card-title">{{ 'create_member.skip_plan.title' | t }}</p>
              <p class="plan-card-meta">{{ 'create_member.skip_plan.sub' | t }}</p>
            </div>
          </button>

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

        <!-- Payment row appears when a plan is selected -->
        @if (selectedPlan()) {
          <div class="payment-row">
            <label class="payment-toggle">
              <mat-checkbox formControlName="paid"></mat-checkbox>
              <div>
                <p class="payment-toggle-title">{{ 'common.mark_paid_now' | t }}</p>
                <p class="payment-toggle-sub">
                  @if (form.value.paid) {
                    Invoice will be created and marked PAID immediately.
                  } @else {
                    Invoice will be created with status OPEN. Member can pay later.
                  }
                </p>
              </div>
            </label>

            @if (form.value.paid) {
              <mat-form-field appearance="outline" class="payment-method-field">
                <mat-label>{{ 'common.payment_method' | t }}</mat-label>
                <mat-select formControlName="paymentMethod">
                  <mat-option value="CASH">
                    <mat-icon class="payment-method-icon">payments</mat-icon> Cash
                  </mat-option>
                  <mat-option value="CARD">
                    <mat-icon class="payment-method-icon">credit_card</mat-icon> Card
                  </mat-option>
                  <mat-option value="BANK_TRANSFER">
                    <mat-icon class="payment-method-icon">account_balance</mat-icon> Bank transfer
                  </mat-option>
                  <mat-option value="OTHER">
                    <mat-icon class="payment-method-icon">more_horiz</mat-icon> Other
                  </mat-option>
                </mat-select>
              </mat-form-field>
            }
          </div>
        }
      </section>

        </mat-dialog-content>
          <mat-dialog-actions align="end">
      <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
      <button type="button" class="btn btn-primary btn-lg"
              (click)="submit()" [disabled]="form.invalid || saving()">
        @if (saving()) {
          <mat-spinner diameter="16"></mat-spinner>
          <span>Creating…</span>
        } @else {
          <mat-icon>check</mat-icon>
          <span>{{ selectedPlan() ? 'Create & invoice' : 'Create member' }}</span>
        }
      </button>
    </mat-dialog-actions>
    </form>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--bg-elevated);
      color: var(--text);
    }

    /* Header */
    .head-left { display: flex; align-items: center; gap: 14px; }
    .head-icon {
      width: 44px; height: 44px;
      border-radius: 12px;
      background: var(--accent-soft);
      color: var(--accent-text);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .head-icon mat-icon { font-size: 22px; height: 22px; width: 22px; }
    .dlg-sub { font-size: 13px; color: var(--text-muted); margin: 4px 0 0; }

    /* Section heads with their own colored icon */
    .section-head {
      display: flex; align-items: flex-start; gap: 12px;
      margin-bottom: 4px;
    }
    .section-icon {
      width: 32px; height: 32px;
      border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .section-icon mat-icon { font-size: 18px; height: 18px; width: 18px; }
    .section-icon-blue {
      background: color-mix(in srgb, var(--info) 12%, transparent);
      color: var(--info);
    }
    .section-icon-accent {
      background: var(--accent-soft);
      color: var(--accent-text);
    }

    /* "More details" disclosure */
    .more-toggle {
      display: inline-flex; align-items: center; gap: 4px;
      align-self: flex-start;
      padding: 6px 10px 6px 6px;
      background: transparent;
      border: 1px dashed var(--border);
      border-radius: var(--radius);
      cursor: pointer;
      color: var(--text-muted);
      font-size: 13px;
      font-family: inherit;
      transition: all 0.15s;
    }
    .more-toggle:hover {
      border-color: var(--accent);
      color: var(--accent-text);
    }
    .more-toggle mat-icon { font-size: 18px; height: 18px; width: 18px; }
    .more-fields { animation: fade-in 0.18s ease; }
    @keyframes fade-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

    /* Plan cards grid — auto-fills */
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
      min-height: 96px;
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
    }
    .plan-card-active:hover { transform: none; }

    .plan-card-title {
      font-size: 14px; font-weight: 600; color: var(--text);
      margin: 0;
      line-height: 1.3;
    }
    .plan-card-meta {
      font-size: 12px; color: var(--text-muted); margin: 2px 0 0;
    }
    .plan-card-bottom {
      display: flex; align-items: baseline; gap: 4px;
    }
    .plan-card-price {
      font-size: 22px; font-weight: 700; color: var(--text);
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
    .plan-card-currency {
      font-size: 12px; color: var(--text-muted); font-weight: 500;
    }
    .plan-card-check {
      position: absolute;
      top: 10px;
      inset-inline-end: 10px;
      width: 22px; height: 22px;
      border-radius: 50%;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
    }
    .plan-card-check mat-icon { font-size: 14px; height: 14px; width: 14px; }

    /* Skip card */
    .plan-card-skip {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      grid-column: span 2;
      min-height: 0;
      background: var(--bg-subtle);
      border-style: dashed;
    }
    .plan-card-skip mat-icon { color: var(--text-muted); }
    .plan-card-skip.plan-card-active {
      background: var(--accent-soft);
      border-style: solid;
    }
    .plan-card-skip.plan-card-active mat-icon { color: var(--accent-text); }

    /* Payment row — appears when a plan is selected */
    .payment-row {
      display: flex; flex-direction: column;
      gap: 14px;
      padding: 16px;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      animation: fade-in 0.18s ease;
    }
    .payment-toggle {
      display: flex; align-items: flex-start; gap: 12px;
      cursor: pointer;
    }
    .payment-toggle-title {
      font-size: 14px; font-weight: 600; color: var(--text); margin: 0;
    }
    .payment-toggle-sub {
      font-size: 12px; color: var(--text-muted); margin: 4px 0 0;
      line-height: 1.4;
    }
    .payment-method-field { width: 100%; }
    .payment-method-icon {
      vertical-align: middle;
      font-size: 16px !important; height: 16px !important; width: 16px !important;
      margin-inline-end: 4px;
      color: var(--text-muted);
    }
  `],
})
export class CreateMemberDialog implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(MemberApi);
  private planApi = inject(PlanApi);
  private ref = inject(MatDialogRef<CreateMemberDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);
  showMore = signal(false);
  plans = signal<MembershipPlan[]>([]);

  form = this.fb.nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: [''],
    phone: [''],
    dateOfBirth: [null as Date | null],
    gender: [''],
    joinedAt: [new Date() as Date | null],
    address: [''],
    emergencyContactName: [''],
    emergencyContactPhone: [''],
    planId: [null as string | null],
    paid: [false],
    paymentMethod: ['CASH'],
  });

  selectedPlan = computed(() => {

    const id = this.form.controls.planId.value;
    return id ? this.plans().find(p => p.id === id) ?? null : null;
  });

  ngOnInit(): void {
    this.planApi.list(true).subscribe(p => this.plans.set(p));
    // selectedPlan() is a computed signal; recompute trigger is the planId
    // formControl write below in selectPlan().
  }

  selectPlan(id: string | null): void {
    this.form.patchValue({ planId: id });
    // Force the computed to re-evaluate by writing to the plans signal
    // (FormControl writes don't trigger signal recomputes by themselves).
    this.plans.update(v => [...v]);
  }

  formatInterval(p: MembershipPlan): string {
    const n = p.intervalCount;
    const unit = (p.billingInterval ?? 'MONTH').toLowerCase();
    return n === 1 ? `1 ${unit}` : `${n} ${unit}s`;
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const payload: any = {
      firstName: v.firstName,
      lastName: v.lastName,
      email: v.email || undefined,
      phone: v.phone || undefined,
      dateOfBirth: v.dateOfBirth ? toIso(v.dateOfBirth) : undefined,
      gender: v.gender || undefined,
      joinedAt: v.joinedAt ? toIso(v.joinedAt) : undefined,
      address: v.address || undefined,
      emergencyContactName: v.emergencyContactName || undefined,
      emergencyContactPhone: v.emergencyContactPhone || undefined,
      planId: v.planId || undefined,
      paid: v.planId ? !!v.paid : undefined,
      paymentMethod: (v.planId && v.paid) ? v.paymentMethod : undefined,
    };

    this.api.create(payload).subscribe({
      next: () => {
        this.saving.set(false);
        this.snack.open(
          v.planId ? 'Member added and invoice created.' : 'Member added.',
          'OK',
          { duration: 2500 },
        );
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }
}

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
