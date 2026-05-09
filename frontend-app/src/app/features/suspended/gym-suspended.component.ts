import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '@core/auth/auth.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-gym-suspended',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="suspended-page">
      <div class="suspended-card card">
        <div class="suspended-icon">
          <mat-icon>lock</mat-icon>
        </div>

        <h1 class="suspended-title">Account suspended</h1>
        <p class="suspended-sub">
          This gym has been suspended due to non-payment of the platform subscription.
          Service is paused until the outstanding balance is settled.
        </p>

        <div class="suspended-steps">
          <div class="suspended-step">
            <span class="step-num">1</span>
            <div>
              <p class="step-title">Contact platform support</p>
              <p class="step-sub">Email <a href="mailto:billing&#64;gym-saas.io">billing&#64;gym-saas.io</a> to settle the invoice.</p>
            </div>
          </div>
          <div class="suspended-step">
            <span class="step-num">2</span>
            <div>
              <p class="step-title">Settle the balance</p>
              <p class="step-sub">Account reactivates within 5 minutes of payment.</p>
            </div>
          </div>
          <div class="suspended-step">
            <span class="step-num">3</span>
            <div>
              <p class="step-title">Resume training</p>
              <p class="step-sub">All your data is preserved.</p>
            </div>
          </div>
        </div>

        <div class="suspended-footer">
          <p class="suspended-email">{{ email }}</p>
          <button class="btn" (click)="logout()">
            <mat-icon>logout</mat-icon>
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .suspended-page {
      min-height: 100vh;
      background: var(--bg);
      display: flex; align-items: center; justify-content: center;
      padding: 24px;
    }
    .suspended-card {
      max-width: 520px;
      width: 100%;
      padding: 36px 32px;
      text-align: center;
    }
    .suspended-icon {
      width: 64px; height: 64px;
      border-radius: 16px;
      background: color-mix(in srgb, var(--danger) 12%, transparent);
      color: var(--danger);
      display: inline-flex; align-items: center; justify-content: center;
      margin-bottom: 20px;
    }
    .suspended-icon mat-icon { font-size: 32px; height: 32px; width: 32px; }
    .suspended-title {
      font-size: 24px; font-weight: 700; color: var(--text);
      margin: 0 0 8px;
      letter-spacing: -0.02em;
    }
    .suspended-sub {
      font-size: 14px; color: var(--text-muted);
      margin: 0 0 32px;
      line-height: 1.5;
    }
    .suspended-steps {
      display: flex; flex-direction: column; gap: 16px;
      margin-bottom: 28px;
      text-align: start;
    }
    .suspended-step {
      display: flex; gap: 12px; align-items: flex-start;
    }
    .step-num {
      width: 28px; height: 28px;
      border-radius: 50%;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
      font-size: 13px; font-weight: 600;
      flex-shrink: 0;
    }
    .step-title { font-size: 14px; font-weight: 600; color: var(--text); margin: 0 0 2px; }
    .step-sub   { font-size: 13px; color: var(--text-muted); margin: 0; }
    .step-sub a { color: var(--accent-text); text-decoration: underline; }

    .suspended-footer {
      display: flex; align-items: center; justify-content: space-between;
      gap: 12px;
      padding-top: 20px;
      border-top: 1px solid var(--border);
    }
    .suspended-email {
      font-family: var(--font-mono);
      font-size: 12px; color: var(--text-muted);
      margin: 0;
    }
  `],
})
export class GymSuspendedComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = this.auth.user()?.email ?? '—';

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
