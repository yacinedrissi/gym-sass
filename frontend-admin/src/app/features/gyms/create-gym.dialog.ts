import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AdminGymApi } from '@core/services/admin.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'create-gym-dialog',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ 'admin.new_tenant' | t }}</h2>

    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content>

        <p class="dlg-section-sub">Provision a new gym onto the platform.</p>

        <p class="dlg-section-title" style="margin-top: 8px">{{ 'admin.gym_profile' | t }}</p>

        <div class="dlg-grid">
          <mat-form-field appearance="outline" class="span-2">
            <mat-label>{{ 'admin.gym_name' | t }}</mat-label>
            <input matInput formControlName="name" required placeholder="Iron Forge Gym">
          </mat-form-field>

          <mat-form-field appearance="outline" class="span-2">
            <mat-label>URL slug</mat-label>
            <input matInput formControlName="slug" required placeholder="iron-forge">
            <mat-hint>Lowercase letters, numbers, dashes</mat-hint>
            @if (form.controls.slug.touched && form.controls.slug.invalid) {
              <mat-error>Use lowercase letters, numbers, and dashes only</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ "settings.gym.city" | t }}</mat-label>
            <input matInput formControlName="city" placeholder="Casablanca">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Country (ISO code)</mat-label>
            <input matInput formControlName="country" maxlength="2" placeholder="MA">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ "common.currency" | t }}</mat-label>
            <mat-select formControlName="currency" panelClass="select-panel-themed">
              <mat-option value="MAD">MAD — Moroccan Dirham</mat-option>
              <mat-option value="EUR">EUR — Euro</mat-option>
              <mat-option value="USD">USD — US Dollar</mat-option>
              <mat-option value="GBP">GBP — Pound Sterling</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Timezone</mat-label>
            <input matInput formControlName="timezone" placeholder="Africa/Casablanca">
          </mat-form-field>

          <mat-form-field appearance="outline" class="span-2">
            <mat-label>{{ "settings.gym.address" | t }}</mat-label>
            <input matInput formControlName="address">
          </mat-form-field>
        </div>

        <p class="dlg-section-title" style="margin-top: 16px">{{ 'admin.initial_owner' | t }}</p>
        <p class="dlg-section-sub">The first user with access to manage this gym.</p>

        <div class="dlg-grid">
          <mat-form-field appearance="outline">
            <mat-label>{{ "common.first_name" | t }}</mat-label>
            <input matInput formControlName="ownerFirstName" required>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ "common.last_name" | t }}</mat-label>
            <input matInput formControlName="ownerLastName" required>
          </mat-form-field>

          <mat-form-field appearance="outline" class="span-2">
            <mat-label>Email address</mat-label>
            <input matInput type="email" formControlName="ownerEmail" required
                   autocomplete="off" placeholder="owner@example.com">
          </mat-form-field>

          <mat-form-field appearance="outline" class="span-2">
            <mat-label>{{ "users.dialog.initial_password" | t }}</mat-label>
            <input matInput
                   [type]="showPwd() ? 'text' : 'password'"
                   formControlName="ownerPassword"
                   autocomplete="new-password" required>
            <button matSuffix mat-icon-button type="button"
                    class="!w-9 !h-9"
                    (click)="showPwd.set(!showPwd())"
                    [attr.aria-label]="showPwd() ? 'Hide password' : 'Show password'">
              <mat-icon>{{ showPwd() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            <mat-hint>Sent to the owner via email — they should change it on first login</mat-hint>
            @if (form.controls.ownerPassword.touched && form.controls.ownerPassword.invalid) {
              <mat-error>At least 8 characters</mat-error>
            }
          </mat-form-field>
        </div>

        <!-- Info box -->
        <div class="dlg-info">
          <mat-icon class="dlg-info-icon">info_outline</mat-icon>
          <p>
            Tenant starts in <strong>TRIAL</strong> status with a 14-day window.
            The owner is granted the <strong>GYM_OWNER</strong> role automatically.
          </p>
        </div>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
        <button type="submit" class="btn btn-primary"
                [disabled]="form.invalid || saving()">
          @if (saving()) {
            <mat-spinner diameter="16"></mat-spinner>
            <span>Provisioning…</span>
          } @else {
            <mat-icon>check</mat-icon>
            <span>{{ 'admin.onboard_tenant' | t }}</span>
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: [`
    /* Info banner used inside the dialog content */
    .dlg-info {
      display: flex;
      gap: 10px;
      padding: 12px 14px;
      border-radius: var(--radius);
      background: color-mix(in srgb, var(--info) 8%, transparent);
      border: 1px solid color-mix(in srgb, var(--info) 22%, transparent);
      color: var(--text);
      font-size: 13px;
      line-height: 1.45;
      margin-top: 8px;
    }
    .dlg-info-icon {
      color: var(--info);
      font-size: 18px; height: 18px; width: 18px;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .dlg-info p { margin: 0; }
    .dlg-info strong { color: var(--text); font-weight: 600; }
  `],
})
export class CreateGymDialog {
  private fb = inject(FormBuilder);
  private api = inject(AdminGymApi);
  private ref = inject(MatDialogRef<CreateGymDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);
  showPwd = signal(false);

  form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    slug: ['', [Validators.required, Validators.pattern(/^[a-z0-9-]+$/)]],
    address: [''],
    city: [''],
    country: ['MA'],
    currency: ['MAD'],
    timezone: ['Africa/Casablanca'],
    ownerFirstName: ['', Validators.required],
    ownerLastName: ['', Validators.required],
    ownerEmail: ['', [Validators.required, Validators.email]],
    ownerPassword: ['', [Validators.required, Validators.minLength(8)]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const payload: any = { ...v };
    Object.keys(payload).forEach(k => payload[k] === '' && delete payload[k]);

    this.api.create(payload).subscribe({
      next: (g) => {
        this.saving.set(false);
        this.snack.open(`Tenant "${g.name}" provisioned.`, 'OK', { duration: 3000 });
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }
}
