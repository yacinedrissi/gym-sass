import { Component, Inject, inject, signal, OnInit } from '@angular/core';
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
import { MatSnackBar } from '@angular/material/snack-bar';
import { TrainingApi, Trainer } from '@core/services/training.api';
import { MemberApi } from '@core/services/member.api';
import { Member } from '@core/models/models';

@Component({
  selector: 'book-session-dialog',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatDatepickerModule, MatNativeDateModule,
    MatIconModule, MatProgressSpinnerModule,
  ],
  template: `
    <h2 mat-dialog-title>Book PT session</h2>
<form [formGroup]="form" (ngSubmit)="submit()">
        <mat-dialog-content>

      <mat-form-field appearance="outline">
        <mat-label>Member</mat-label>
        <mat-select formControlName="memberId" required>
          @for (m of members(); track m.id) {
            <mat-option [value]="m.id">
              {{ m.firstName }} {{ m.lastName }} · {{ m.memberCode }}
            </mat-option>
          }
        </mat-select>
      </mat-form-field>

      <div class="dlg-grid">
        <mat-form-field appearance="outline">
          <mat-label>Date</mat-label>
          <input matInput [matDatepicker]="dp" formControlName="date" required>
          <mat-datepicker-toggle matIconSuffix [for]="dp"></mat-datepicker-toggle>
          <mat-datepicker #dp></mat-datepicker>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Time</mat-label>
          <input matInput type="time" formControlName="time" required>
        </mat-form-field>
      </div>

      <div class="dlg-grid">
        <mat-form-field appearance="outline">
          <mat-label>Duration (min)</mat-label>
          <mat-select formControlName="durationMinutes">
            <mat-option [value]="30">30 min</mat-option>
            <mat-option [value]="45">45 min</mat-option>
            <mat-option [value]="60">60 min</mat-option>
            <mat-option [value]="90">90 min</mat-option>
            <mat-option [value]="120">120 min</mat-option>
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Price</mat-label>
          <input matInput type="number" formControlName="price" required>
          <span matTextSuffix>MAD</span>
        </mat-form-field>
      </div>

      <mat-form-field appearance="outline">
        <mat-label>Notes (optional)</mat-label>
        <textarea matInput formControlName="notes" rows="2"></textarea>
      </mat-form-field>
        </mat-dialog-content>
          <mat-dialog-actions align="end">
      <button type="button" mat-dialog-close class="btn">Cancel</button>
      <button type="button" class="btn btn-primary" (click)="submit()" [disabled]="form.invalid || saving()">
        @if (saving()) { <mat-spinner diameter="14"></mat-spinner> }
        <span>Book session</span>
      </button>
    </mat-dialog-actions>
    </form>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; height: 100%; background: var(--bg-elevated); color: var(--text); }
    .head-left { display: flex; align-items: center; gap: 12px; }
    .head-icon {
      width: 36px; height: 36px;
      border-radius: 8px;
      background: var(--accent-soft); color: var(--accent-text);
      display: flex; align-items: center; justify-content: center;
    }
    .head-icon mat-icon { font-size: 18px; height: 18px; width: 18px; }
    .dlg-sub { font-size: 12px; color: var(--text-muted); margin: 2px 0 0; }
    .dlg-footer {
      display: flex; justify-content: flex-end; gap: 8px;
      padding: 14px 22px;
      border-top: 1px solid var(--border);
      background: var(--bg-elevated);
      flex-shrink: 0;
    }
    @media (max-width: 600px) {
      .dlg-footer .btn { flex: 1; justify-content: center; }
    }
  `],
})
export class BookSessionDialog implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(TrainingApi);
  private memberApi = inject(MemberApi);
  private ref = inject(MatDialogRef<BookSessionDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);
  members = signal<Member[]>([]);

  form = this.fb.nonNullable.group({
    memberId: ['', Validators.required],
    date: [new Date(), Validators.required],
    time: ['10:00', Validators.required],
    durationMinutes: [60, Validators.required],
    price: [this.data.trainer.defaultSessionPrice ?? 300, [Validators.required, Validators.min(0)]],
    notes: [''],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: { trainer: Trainer }) {}

  ngOnInit(): void {
    this.memberApi.list({ size: 200 }).subscribe(p => this.members.set(p.content));
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const [hh, mm] = v.time.split(':').map(Number);
    const startsAt = new Date(v.date);
    startsAt.setHours(hh, mm, 0, 0);

    this.api.createSession({
      trainerId: this.data.trainer.id,
      memberId: v.memberId,
      startsAt: startsAt.toISOString(),
      durationMinutes: v.durationMinutes,
      price: Number(v.price),
      notes: v.notes || undefined,
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.snack.open('Session booked.', 'OK', { duration: 2000 });
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }
}
