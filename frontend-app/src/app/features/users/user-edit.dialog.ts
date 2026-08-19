import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { UserApi } from '@core/services/user.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Role, User } from '@core/models/models';
import { AuthService } from '@core/auth/auth.service';

@Component({
  selector: 'user-edit-dialog',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatCheckboxModule,
    MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="bg-[var(--bg-elevated)]">
      <h2 mat-dialog-title>{{ data.user ? 'EDIT USER' : 'NEW USER' }}</h2>

      <form [formGroup]="form" (ngSubmit)="submit()">
        <mat-dialog-content>
        <div class="dlg-grid">
          <mat-form-field appearance="outline">
            <mat-label>{{ "common.first_name" | t }}</mat-label>
            <input matInput formControlName="firstName" required>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ "common.last_name" | t }}</mat-label>
            <input matInput formControlName="lastName" required>
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline">
          <mat-label>{{ "common.email" | t }}</mat-label>
          <input matInput type="email" formControlName="email" required [readonly]="!!data.user">
          @if (data.user) {
            <mat-hint>{{ "users.dialog.email_locked" | t }}</mat-hint>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>{{ "common.phone" | t }}</mat-label>
          <input matInput formControlName="phone">
        </mat-form-field>

        @if (!data.user) {
          <mat-form-field appearance="outline">
            <mat-label>{{ "users.dialog.initial_password" | t }}</mat-label>
            <input matInput type="text" formControlName="password" required>
            <mat-hint>Min 8 characters. User can change later.</mat-hint>
          </mat-form-field>
        }

        <mat-form-field appearance="outline">
          <mat-label>{{ "users.col.roles" | t }}</mat-label>
          <mat-select formControlName="roles" multiple required>
            @for (r of availableRoles; track r) {
              <mat-option [value]="r">{{ r.replace('_', ' ') }}</mat-option>
            }
          </mat-select>
          <mat-hint>{{ rolesHint }}</mat-hint>
        </mat-form-field>

        @if (data.user && data.user.id !== currentUserId) {
          <mat-checkbox formControlName="enabled" color="warn" class="block py-2">
            Account enabled
          </mat-checkbox>
        }

        <div class="flex justify-end gap-3 pt-2">
          <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
          <button type="submit" class="btn btn-primary flex items-center gap-2"
                  [disabled]="form.invalid || saving()">
            @if (saving()) { <mat-spinner diameter="16"></mat-spinner> }
            <span>{{ data.user ? 'Save Changes' : 'Create User' }}</span>
          </button>
        </div>
      </mat-dialog-content></form>
    </div>
  `,
})
export class UserEditDialog {
  private fb = inject(FormBuilder);
  private api = inject(UserApi);
  private auth = inject(AuthService);
  private ref = inject(MatDialogRef<UserEditDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);
  currentUserId = this.auth.user()?.id;

  /** Roles available for assignment based on caller's privileges. */
  availableRoles: Role[] = (() => {
    const me = this.auth.user();
    if (!me) return [];
    if (me.roles.includes('SUPER_ADMIN')) {
      return ['SUPER_ADMIN', 'GYM_OWNER', 'GYM_STAFF', 'TRAINER', 'MEMBER'];
    }
    if (me.roles.includes('GYM_OWNER')) {
      return ['GYM_OWNER', 'GYM_STAFF', 'TRAINER', 'MEMBER'];
    }
    return ['MEMBER', 'TRAINER'];
  })();

  rolesHint = this.availableRoles.length === 5
    ? 'Super admin can assign any role'
    : this.availableRoles.length === 4
      ? 'You can grant any role except SUPER_ADMIN'
      : 'Staff can only assign MEMBER or TRAINER roles';

  form = this.fb.nonNullable.group({
    email: [this.data.user?.email ?? '', [Validators.required, Validators.email]],
    password: [''],
    firstName: [this.data.user?.firstName ?? '', Validators.required],
    lastName: [this.data.user?.lastName ?? '', Validators.required],
    phone: [this.data.user?.phone ?? ''],
    roles: [this.data.user?.roles ?? ['MEMBER'] as Role[], Validators.required],
    enabled: [this.data.user?.enabled ?? true],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: { user: User | null }) {
    if (!data.user) {
      this.form.controls.password.addValidators([Validators.required, Validators.minLength(8)]);
      this.form.controls.password.updateValueAndValidity();
    }
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();

    if (this.data.user) {
      this.api.update(this.data.user.id, {
        firstName: v.firstName, lastName: v.lastName,
        phone: v.phone || undefined, roles: v.roles, enabled: v.enabled,
      }).subscribe({
        next: () => {
          this.saving.set(false);
          this.snack.open('User updated.', 'OK', { duration: 2500 });
          this.ref.close(true);
        },
        error: () => this.saving.set(false),
      });
    } else {
      this.api.create({
        email: v.email, password: v.password,
        firstName: v.firstName, lastName: v.lastName,
        phone: v.phone || undefined, roles: v.roles,
      }).subscribe({
        next: () => {
          this.saving.set(false);
          this.snack.open('User created.', 'OK', { duration: 2500 });
          this.ref.close(true);
        },
        error: () => this.saving.set(false),
      });
    }
  }
}
