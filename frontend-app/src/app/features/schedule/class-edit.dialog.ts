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
import { ClassApi, GymClass, DayOfWeek } from '@core/services/class.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ConfirmService } from '../../shared/dialogs/confirm.service';

@Component({
  selector: 'class-edit-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule,
            MatFormFieldModule, MatInputModule, MatSelectModule,
            MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="bg-[var(--bg-elevated)]">
      <h2 mat-dialog-title>{{ 'class_edit.title' | t }}</h2>

      <form [formGroup]="form" (ngSubmit)="submit()">
        <mat-dialog-content>
        <mat-form-field appearance="outline">
          <mat-label>Name</mat-label>
          <input matInput formControlName="name" required>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>{{ "common.description" | t }}</mat-label>
          <textarea matInput formControlName="description" rows="2"></textarea>
        </mat-form-field>

        <div class="dlg-grid">
          <mat-form-field appearance="outline">
            <mat-label>Discipline</mat-label>
            <mat-select formControlName="discipline">
              @for (d of disciplines; track d) {
                <mat-option [value]="d">{{ d }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Room</mat-label>
            <input matInput formControlName="room">
          </mat-form-field>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <mat-form-field appearance="outline">
            <mat-label>Day</mat-label>
            <mat-select formControlName="dayOfWeek" required>
              @for (d of days; track d) {
                <mat-option [value]="d">{{ d }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'class_edit.start_time' | t }}</mat-label>
            <input matInput type="time" formControlName="startTime" required>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Duration (min)</mat-label>
            <input matInput type="number" formControlName="durationMinutes" min="15" max="240" required>
          </mat-form-field>
        </div>

        <div class="dlg-grid">
          <mat-form-field appearance="outline">
            <mat-label>{{ "schedule.capacity" | t }}</mat-label>
            <input matInput type="number" formControlName="capacity" min="1" max="500" required>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Color</mat-label>
            <input matInput type="color" formControlName="colorHex">
          </mat-form-field>
        </div>

        <div class="flex justify-end gap-3 pt-2">
          <button type="button" mat-dialog-close class="btn">{{ "common.cancel" | t }}</button>
          @if (data.gymClass) {
            <button type="button" (click)="deactivate()" class="btn" style="background:var(--text-muted);color:var(--bg-elevated)">
              Deactivate
            </button>
          }
          <button type="submit" class="btn btn-primary flex items-center gap-2"
                  [disabled]="form.invalid || saving()">
            @if (saving()) { <mat-spinner diameter="14"></mat-spinner> }
            <span>{{ data.gymClass ? 'Save' : 'Create' }}</span>
          </button>
        </div>
      </mat-dialog-content></form>
    </div>
  `,
})
export class ClassEditDialog {
  private fb = inject(FormBuilder);
  private confirm = inject(ConfirmService);
  private api = inject(ClassApi);
  private ref = inject(MatDialogRef<ClassEditDialog>);
  private snack = inject(MatSnackBar);

  saving = signal(false);

  days: DayOfWeek[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
  disciplines = ['yoga', 'hiit', 'spin', 'crossfit', 'boxing', 'strength', 'pilates', 'dance', 'cardio', 'mobility'];

  form = this.fb.nonNullable.group({
    name: [this.data.gymClass?.name ?? '', Validators.required],
    description: [this.data.gymClass?.description ?? ''],
    discipline: [this.data.gymClass?.discipline ?? ''],
    room: [this.data.gymClass?.room ?? ''],
    dayOfWeek: [this.data.gymClass?.dayOfWeek ?? 'MONDAY' as DayOfWeek, Validators.required],
    startTime: [(this.data.gymClass?.startTime ?? '18:00:00').substring(0, 5), Validators.required],
    durationMinutes: [this.data.gymClass?.durationMinutes ?? 60, [Validators.required, Validators.min(15)]],
    capacity: [this.data.gymClass?.capacity ?? 20, [Validators.required, Validators.min(1)]],
    colorHex: [this.data.gymClass?.colorHex ?? '#e63946'],
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: { gymClass: GymClass | null }) {}

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    const body = {
      name: v.name,
      description: v.description || undefined,
      discipline: v.discipline || undefined,
      room: v.room || undefined,
      dayOfWeek: v.dayOfWeek,
      startTime: v.startTime + ':00',
      durationMinutes: Number(v.durationMinutes),
      capacity: Number(v.capacity),
      colorHex: v.colorHex,
    };

    const op$ = this.data.gymClass
      ? this.api.update(this.data.gymClass.id, body)
      : this.api.create(body);

    op$.subscribe({
      next: () => {
        this.saving.set(false);
        this.snack.open(this.data.gymClass ? 'Class updated.' : 'Class created.', 'OK', { duration: 2500 });
        this.ref.close(true);
      },
      error: () => this.saving.set(false),
    });
  }

  async deactivate(): Promise<void> {
    if (!this.data.gymClass) return;
    const ok = await this.confirm.warn({ title: 'Deactivate this class?', message: 'Existing sessions remain on the schedule, but no new ones will be generated automatically.', confirmLabel: 'Deactivate' });
    if (!ok) return;
    this.api.delete(this.data.gymClass.id).subscribe(() => {
      this.snack.open('Class deactivated.', 'OK', { duration: 2500 });
      this.ref.close(true);
    });
  }
}
