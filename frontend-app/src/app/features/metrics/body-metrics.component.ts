import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BodyMetricApi, BodyMetric, MetricKind } from '@core/services/metric.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ConfirmService } from '../../shared/dialogs/confirm.service';

interface MetricChart {
  kind: MetricKind;
  label: string;
  unit: string;
  values: BodyMetric[];
  latest?: BodyMetric;
  trend: number; // delta from oldest to newest, > 0 = up
}

const KIND_LABELS: Record<MetricKind, string> = {
  WEIGHT: 'Weight',
  BODY_FAT_PCT: 'Body Fat',
  MUSCLE_MASS: 'Muscle Mass',
  BMI: 'BMI',
  WAIST: 'Waist',
  CHEST: 'Chest',
  HIPS: 'Hips',
  ARM: 'Arm',
  THIGH: 'Thigh',
  NECK: 'Neck',
  RESTING_HR: 'Resting HR',
  BLOOD_PRESSURE_SYS: 'BP (sys)',
  BLOOD_PRESSURE_DIA: 'BP (dia)',
  OTHER: 'Other',
};

const KIND_DEFAULT_UNITS: Record<MetricKind, string> = {
  WEIGHT: 'kg',
  BODY_FAT_PCT: '%',
  MUSCLE_MASS: 'kg',
  BMI: '',
  WAIST: 'cm',
  CHEST: 'cm',
  HIPS: 'cm',
  ARM: 'cm',
  THIGH: 'cm',
  NECK: 'cm',
  RESTING_HR: 'bpm',
  BLOOD_PRESSURE_SYS: 'mmHg',
  BLOOD_PRESSURE_DIA: 'mmHg',
  OTHER: '',
};

@Component({
  selector: 'app-body-metrics',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule,
            MatFormFieldModule, MatInputModule, MatSelectModule,
            MatDatepickerModule, MatNativeDateModule,
            MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="space-y-4">

      <!-- Add a reading -->
      <div class="bg-[var(--border)] p-4">
        <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-2">{{ 'metrics.log_reading' | t }}</p>
        <form [formGroup]="form" (ngSubmit)="addReading()" class="grid grid-cols-1 md:grid-cols-5 gap-2">
          <mat-form-field appearance="outline" class="md:col-span-1">
            <mat-label>Type</mat-label>
            <mat-select formControlName="kind" required (selectionChange)="onKindChange($event.value)">
              @for (k of allKinds; track k) {
                <mat-option [value]="k">{{ kindLabel(k) }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline" class="md:col-span-1">
            <mat-label>Value</mat-label>
            <input matInput type="number" step="0.01" formControlName="value" required>
          </mat-form-field>
          <mat-form-field appearance="outline" class="md:col-span-1">
            <mat-label>Unit</mat-label>
            <input matInput formControlName="unit" required>
          </mat-form-field>
          <mat-form-field appearance="outline" class="md:col-span-1">
            <mat-label>{{ "common.date" | t }}</mat-label>
            <input matInput [matDatepicker]="dp" formControlName="recordedOn" required>
            <mat-datepicker-toggle matIconSuffix [for]="dp"></mat-datepicker-toggle>
            <mat-datepicker #dp></mat-datepicker>
          </mat-form-field>
          <button type="submit" class="btn btn-primary md:col-span-1 self-start mt-1 flex items-center justify-center gap-2"
                  [disabled]="form.invalid || saving()">
            @if (saving()) { <mat-spinner diameter="14"></mat-spinner> }
            <mat-icon>add</mat-icon>
            <span>LOG</span>
          </button>
        </form>
      </div>

      @if (loading()) {
        <div class="flex justify-center py-8"><mat-spinner diameter="32"></mat-spinner></div>
      } @else if (charts().length === 0) {
        <div class="bg-white border border-[var(--border)] py-12 text-center">
          <mat-icon class="text-5xl text-[var(--text-muted)] opacity-40">monitoring</mat-icon>
          <p class="mt-3 font-mono uppercase tracking-widest text-sm text-[var(--text-muted)]">
            No measurements yet. Log the first reading above.
          </p>
        </div>
      } @else {
        <!-- Chart grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-1 bg-[var(--border)]">
          @for (chart of charts(); track chart.kind) {
            <div class="bg-white p-4">
              <div class="flex items-baseline justify-between mb-2">
                <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)]">{{ chart.label }}</p>
                @if (chart.latest) {
                  <span class="text-xs font-mono text-[var(--text-muted)]">{{ chart.latest.recordedOn }}</span>
                }
              </div>
              @if (chart.latest) {
                <div class="flex items-baseline gap-3 mb-3">
                  <p class="font-semibold tracking-tight text-4xl">{{ chart.latest.value }}</p>
                  <p class="text-sm font-mono text-[var(--text-muted)]">{{ chart.latest.unit }}</p>
                  @if (chart.values.length > 1) {
                    <span class="text-sm font-mono ml-auto"
                          [class.text-\\[var\\(--color-acid\\)\\]]="isImprovement(chart.kind, chart.trend)"
                          [class.text-\\[var\\(--color-blood\\)\\]]="!isImprovement(chart.kind, chart.trend)">
                      {{ chart.trend > 0 ? '+' : '' }}{{ chart.trend.toFixed(1) }}
                    </span>
                  }
                </div>

                <!-- Inline SVG sparkline -->
                @if (chart.values.length >= 2) {
                  <svg viewBox="0 0 200 50" class="w-full h-12" preserveAspectRatio="none">
                    <polyline
                      [attr.points]="sparklinePoints(chart.values)"
                      fill="none" [attr.stroke]="trendColor(chart.kind, chart.trend)" stroke-width="1.5"/>
                    <!-- end-point dot -->
                    <circle [attr.cx]="lastPoint(chart.values).x"
                            [attr.cy]="lastPoint(chart.values).y"
                            r="2.5" [attr.fill]="trendColor(chart.kind, chart.trend)"/>
                  </svg>
                }

                <p class="text-[10px] font-mono text-[var(--text-muted)] mt-2">
                  {{ chart.values.length }} reading{{ chart.values.length === 1 ? '' : 's' }}
                </p>
              }
            </div>
          }
        </div>

        <!-- Recent readings table -->
        <div class="bg-white border border-[var(--border)]">
          <div class="px-4 py-2 border-b border-[var(--border)]">
            <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)]">Recent</p>
          </div>
          <table class="data-table">
            <thead>
              <tr><th>{{ "common.date" | t }}</th><th>{{ 'metrics.col.type' | t }}</th><th class="text-right">{{ 'metrics.col.value' | t }}</th><th>{{ 'metrics.col.unit' | t }}</th><th></th></tr>
            </thead>
            <tbody>
              @for (m of recent(); track m.id) {
                <tr>
                  <td class="font-mono text-xs">{{ m.recordedOn }}</td>
                  <td>{{ kindLabel(m.kind) }}</td>
                  <td class="text-right font-mono font-semibold">{{ m.value }}</td>
                  <td class="font-mono text-xs">{{ m.unit }}</td>
                  <td class="text-right">
                    <button (click)="remove(m)" class="text-[var(--text-muted)] hover:text-[var(--accent)]">
                      <mat-icon class="text-base">close</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class BodyMetricsComponent implements OnInit {
  memberId = input.required<string>();

  private fb = inject(FormBuilder);

  private confirm = inject(ConfirmService);
  private api = inject(BodyMetricApi);
  private snack = inject(MatSnackBar);

  loading = signal(true);
  saving = signal(false);
  metrics = signal<BodyMetric[]>([]);

  allKinds: MetricKind[] = Object.keys(KIND_LABELS) as MetricKind[];

  form = this.fb.nonNullable.group({
    kind: ['WEIGHT' as MetricKind, Validators.required],
    value: [0, [Validators.required, Validators.min(0)]],
    unit: ['kg', Validators.required],
    recordedOn: [new Date(), Validators.required],
  });

  charts = computed<MetricChart[]>(() => {
    const grouped = new Map<MetricKind, BodyMetric[]>();
    for (const m of this.metrics()) {
      const arr = grouped.get(m.kind) ?? [];
      arr.push(m);
      grouped.set(m.kind, arr);
    }
    const out: MetricChart[] = [];
    for (const [kind, vals] of grouped.entries()) {
      // sorted ASC by recordedOn from API
      const latest = vals[vals.length - 1];
      const oldest = vals[0];
      out.push({
        kind,
        label: KIND_LABELS[kind],
        unit: latest?.unit ?? '',
        values: vals,
        latest,
        trend: latest && oldest ? Number(latest.value) - Number(oldest.value) : 0,
      });
    }
    // Show weight first, then body fat, then others
    const order: MetricKind[] = ['WEIGHT', 'BODY_FAT_PCT', 'MUSCLE_MASS', 'WAIST', 'CHEST', 'HIPS'];
    return out.sort((a, b) => {
      const ai = order.indexOf(a.kind), bi = order.indexOf(b.kind);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  });

  recent = computed(() =>
    [...this.metrics()].sort((a, b) =>
      new Date(b.recordedOn).getTime() - new Date(a.recordedOn).getTime()
    ).slice(0, 12)
  );

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.byMember(this.memberId()).subscribe({
      next: ms => { this.metrics.set(ms); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  onKindChange(k: MetricKind): void {
    this.form.controls.unit.setValue(KIND_DEFAULT_UNITS[k] || '');
  }

  addReading(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api.create({
      memberId: this.memberId(),
      kind: v.kind,
      value: Number(v.value),
      unit: v.unit,
      recordedOn: this.iso(v.recordedOn),
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.form.controls.value.setValue(0);
        this.snack.open('Reading logged.', 'OK', { duration: 2000 });
        this.load();
      },
      error: () => this.saving.set(false),
    });
  }

  async remove(m: BodyMetric): Promise<void> {
    const ok = await this.confirm.danger({ title: 'Delete this reading?', message: 'The measurement will be permanently removed from the member\'s history.', confirmLabel: 'Delete' });
    if (!ok) return;
    this.api.delete(m.id).subscribe(() => this.load());
  }

  // ---- chart helpers ---------------------------------------------------

  sparklinePoints(values: BodyMetric[]): string {
    if (values.length < 2) return '';
    const nums = values.map(v => Number(v.value));
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const range = max - min || 1;
    const step = 200 / (values.length - 1);
    return values.map((v, i) => {
      const x = i * step;
      const y = 45 - ((Number(v.value) - min) / range) * 40;
      return `${x},${y}`;
    }).join(' ');
  }

  lastPoint(values: BodyMetric[]): { x: number; y: number } {
    if (values.length < 2) return { x: 200, y: 25 };
    const nums = values.map(v => Number(v.value));
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const range = max - min || 1;
    return {
      x: 200,
      y: 45 - ((Number(values[values.length - 1].value) - min) / range) * 40,
    };
  }

  /**
   * For weight/fat/waist a downward trend is improvement; for muscle mass it's the
   * opposite. Used to color the sparkline + delta number.
   */
  isImprovement(kind: MetricKind, trend: number): boolean {
    const upIsBetter: MetricKind[] = ['MUSCLE_MASS'];
    return upIsBetter.includes(kind) ? trend >= 0 : trend <= 0;
  }

  trendColor(kind: MetricKind, trend: number): string {
    return this.isImprovement(kind, trend) ? '#a8e063' : '#e63946';
  }

  kindLabel(k: MetricKind): string { return KIND_LABELS[k]; }

  private iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
