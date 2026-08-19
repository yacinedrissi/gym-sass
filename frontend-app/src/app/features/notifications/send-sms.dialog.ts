import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NotificationApi } from '@core/services/notification.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Member } from '@core/models/models';

@Component({
  selector: 'send-sms-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule,
            MatFormFieldModule, MatInputModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="bg-[var(--bg-elevated)]">
      <h2 mat-dialog-title>{{ 'sms.title' | t }}</h2>

      <div class="px-6 pt-5 pb-2 text-sm">
        <p class="font-mono">
          To <span class="font-semibold">{{ data.member.firstName }} {{ data.member.lastName }}</span>
          @if (data.member.phone) {
            at <span class="font-mono">{{ data.member.phone }}</span>
          } @else {
            <span class="text-[var(--accent)]">— NO PHONE NUMBER ON FILE</span>
          }
        </p>
      </div>

      <form [formGroup]="form" (ngSubmit)="submit()" class="p-6 pt-3 space-y-2">
        <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-1">
          QUICK TEMPLATES
        </p>
        <div class="flex flex-wrap gap-2 mb-3">
          @for (t of templates; track t.label) {
            <button type="button" (click)="applyTemplate(t.body)"
                    class="text-xs font-mono uppercase tracking-widest px-3 py-1.5 border border-[var(--border)] hover:bg-[var(--border)]">
              {{ t.label }}
            </button>
          }
        </div>

        <mat-form-field appearance="outline">
          <mat-label>{{ "common.message" | t }}</mat-label>
          <textarea matInput formControlName="body" rows="4" maxlength="480" required></textarea>
          <mat-hint align="end">{{ form.controls.body.value.length }}/480</mat-hint>
        </mat-form-field>

        <div class="flex justify-end gap-3 pt-2">
          <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
          <button type="submit" class="btn btn-primary flex items-center gap-2"
                  [disabled]="form.invalid || saving() || !data.member.phone">
            @if (saving()) { <mat-spinner diameter="14"></mat-spinner> }
            <mat-icon>send</mat-icon>
            <span>{{ "notifications.dialog.send_sms" | t }}</span>
          </button>
        </div>
      </form>
    </div>
  `,
})
export class SendSmsDialog {
  private fb = inject(FormBuilder);
  private api = inject(NotificationApi);
  private ref = inject(MatDialogRef<SendSmsDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);

  templates = [
    { label: 'Welcome', body: this.welcomeText() },
    { label: 'Renewal reminder', body: this.renewalText() },
    { label: 'Payment received', body: this.thanksText() },
  ];

  form = this.fb.nonNullable.group({
    body: ['', [Validators.required, Validators.maxLength(480)]],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: { member: Member }) {}

  applyTemplate(body: string): void {
    this.form.controls.body.setValue(body);
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.api.sendSms(this.data.member.id, this.form.controls.body.value).subscribe({
      next: n => {
        this.saving.set(false);
        if (n.status === 'SENT') {
          this.snack.open('SMS sent (mock).', 'OK', { duration: 2500 });
        } else {
          this.snack.open('Failed: ' + (n.errorMessage || 'unknown'), 'OK', { duration: 4000 });
        }
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }

  private welcomeText(): string {
    return `Hi ${this.data.member.firstName}, welcome to the gym! Your membership is active. See you on the floor.`;
  }
  private renewalText(): string {
    return `Hi ${this.data.member.firstName}, your membership is up for renewal. Stop by the front desk to keep training.`;
  }
  private thanksText(): string {
    return `Hi ${this.data.member.firstName}, payment received — thanks! Your membership is active.`;
  }
}
