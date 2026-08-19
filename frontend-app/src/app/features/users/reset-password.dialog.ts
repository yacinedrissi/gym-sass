import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { UserApi } from '@core/services/user.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { User } from '@core/models/models';

@Component({
  selector: 'reset-password-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule,
            MatFormFieldModule, MatInputModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ "users.dialog.reset_password" | t }}</h2>

    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content>
        <p class="text-sm">
          Set a new password for
          <span class="font-mono font-semibold">{{ data.user.email }}</span>.
          They'll be signed out of all sessions.
        </p>

        <mat-form-field appearance="outline">
          <mat-label>{{ "users.dialog.new_password" | t }}</mat-label>
          <input matInput type="text" formControlName="newPassword" required>
          <mat-hint>Min 8 characters. Communicate it securely.</mat-hint>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
        <button type="submit" class="btn btn-primary flex items-center gap-2"
                [disabled]="form.invalid || saving()">
          @if (saving()) { <mat-spinner diameter="16"></mat-spinner> }
          <span>{{ "users.action.reset_password" | t }}</span>
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class ResetPasswordDialog {
  private fb = inject(FormBuilder);
  private api = inject(UserApi);
  private ref = inject(MatDialogRef<ResetPasswordDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);

  form = this.fb.nonNullable.group({
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: { user: User }) {}

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.api.resetPassword(this.data.user.id, this.form.controls.newPassword.value).subscribe({
      next: () => {
        this.saving.set(false);
        this.snack.open('Password reset.', 'OK', { duration: 2500 });
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }
}
