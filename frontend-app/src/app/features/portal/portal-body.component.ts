import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MeApi } from '@core/services/me.api';
import { BodyMetricsComponent } from '../metrics/body-metrics.component';

@Component({
  selector: 'app-portal-body',
  standalone: true,
  imports: [CommonModule, MatProgressSpinnerModule, BodyMetricsComponent],
  template: `
    <div class="max-w-4xl mx-auto p-6">
      <header class="mb-6">
        <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-1">// Progress</p>
        <h1 class="font-bold text-4xl">YOUR BODY.</h1>
        <p class="text-sm font-mono text-[var(--text-muted)] mt-2">
          Log readings, watch the line move.
        </p>
      </header>

      @if (loading()) {
        <div class="flex justify-center py-12"><mat-spinner diameter="40"></mat-spinner></div>
      } @else if (memberId(); as id) {
        <app-body-metrics [memberId]="id"></app-body-metrics>
      }
    </div>
  `,
})
export class PortalBodyComponent implements OnInit {
  private api = inject(MeApi);
  loading = signal(true);
  memberId = signal<string | null>(null);

  ngOnInit(): void {
    this.api.whoami().subscribe({
      next: m => { this.memberId.set(m.memberId); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }
}
