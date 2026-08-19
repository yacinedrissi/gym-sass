import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AdminUserApi } from '@core/services/user.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { AdminGymApi } from '@core/services/admin.api';
import { Role } from '@core/models/models';

@Component({
  selector: 'admin-user-create-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule,
            MatFormFieldModule, MatInputModule, MatSelectModule,
            MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div style="background:var(--bg)">
      <header class="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
        <div>
          <h2 class="font-mono text-xl">NEW USER</h2>
        </div>
        <button mat-dialog-close class="text-[var(--text-faint)] hover:text-[var(--warning)]">
          <mat-icon>close</mat-icon>
        </button>
      </header>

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
          <input matInput type="email" formControlName="email" required>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>{{ "users.dialog.initial_password" | t }}</mat-label>
          <input matInput type="text" formControlName="password" required>
          <mat-hint>Min 8 characters</mat-hint>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Tenant (gym)</mat-label>
          <mat-select formControlName="tenantId">
            <mat-option [value]="null">— Platform (no tenant — only for SUPER_ADMIN) —</mat-option>
            @for (g of gyms(); track g.id) {
              <mat-option [value]="g.id">{{ g.name }} ({{ g.city }})</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>{{ "users.col.roles" | t }}</mat-label>
          <mat-select formControlName="roles" multiple required>
            <mat-option value="SUPER_ADMIN">SUPER ADMIN</mat-option>
            <mat-option value="GYM_OWNER">GYM OWNER</mat-option>
            <mat-option value="GYM_STAFF">GYM STAFF</mat-option>
            <mat-option value="TRAINER">TRAINER</mat-option>
            <mat-option value="MEMBER">MEMBER</mat-option>
          </mat-select>
        </mat-form-field>

        <div class="flex justify-end gap-3 pt-2">
          <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
          <button type="submit" class="btn btn-primary flex items-center gap-2"
                  [disabled]="form.invalid || saving()">
            @if (saving()) { <mat-spinner diameter="14"></mat-spinner> }
            <span>CREATE</span>
          </button>
        </div>
      </mat-dialog-content></form>
    </div>
  `,
})
export class AdminUserCreateDialog implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(AdminUserApi);
  private gymApi = inject(AdminGymApi);
  private ref = inject(MatDialogRef<AdminUserCreateDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);
  gyms = signal<Array<{ id: string; name: string; city: string }>>([]);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    tenantId: [null as string | null],
    roles: [['MEMBER'] as Role[], Validators.required],
  });

  ngOnInit(): void {
    this.gymApi.list({ size: 200 }).subscribe(p => this.gyms.set(p.content as any));
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api.create({
      email: v.email,
      password: v.password,
      firstName: v.firstName,
      lastName: v.lastName,
      roles: v.roles,
      tenantId: v.tenantId ?? undefined,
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
