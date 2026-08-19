import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '@core/auth/auth.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { I18nService } from '@core/i18n/i18n.service';
import { SettingsMenuComponent } from '@core/theme/settings-menu.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatProgressSpinnerModule, MatIconModule,
    TranslatePipe, SettingsMenuComponent,
  ],
  template: `
    <div class="login-page">

      <!-- Settings menu floats top-end so users can pick language before they log in -->
      <div class="login-toolbar">
        <app-settings-menu></app-settings-menu>
      </div>

      <div class="login-card-wrap">
        <div class="login-card">

          <!-- Brand -->
          <div class="login-brand">
            <div class="login-logo">
              <mat-icon>fitness_center</mat-icon>
            </div>
            <div>
              <p class="login-brand-name">{{ 'app.name' | t }}</p>
              <p class="login-brand-sub">{{ 'app.tagline' | t }}</p>
            </div>
          </div>

          <!-- Title -->
          <div class="login-title-block">
            <h1 class="login-title">{{ 'login.title' | t }}</h1>
            <p class="login-subtitle">{{ 'login.subtitle' | t }}</p>
          </div>

          <!-- Form -->
          <form [formGroup]="form" (ngSubmit)="submit()" class="login-form" novalidate>

            <div class="field">
              <label class="field-label" for="login-email">{{ 'login.email' | t }}</label>
              <div class="input-wrap">
                <mat-icon class="input-icon">mail_outline</mat-icon>
                <input
                  id="login-email"
                  class="input input-with-icon"
                  type="email"
                  formControlName="email"
                  autocomplete="email"
                  placeholder="you@example.com">
              </div>
            </div>

            <div class="field">
              <label class="field-label" for="login-password">{{ 'login.password' | t }}</label>
              <div class="input-wrap">
                <mat-icon class="input-icon">lock_outline</mat-icon>
                <input
                  id="login-password"
                  class="input input-with-icon input-with-trailing"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••">
                <button
                  type="button"
                  class="input-trailing"
                  (click)="togglePassword()"
                  [attr.aria-label]="(showPassword() ? 'login.hide_password' : 'login.show_password') | t">
                  <mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
                </button>
              </div>
            </div>

            @if (errorMsg()) {
              <div class="login-error" role="alert">
                <mat-icon>error_outline</mat-icon>
                <span>{{ errorMsg() }}</span>
              </div>
            }

            <button
              type="submit"
              class="btn btn-primary btn-lg login-submit"
              [disabled]="form.invalid || loading()">
              @if (loading()) {
                <mat-spinner diameter="18"></mat-spinner>
              }
              <span>{{ 'login.submit' | t }}</span>
            </button>

          </form>

          <!-- Demo hint -->
          <div class="login-demo">
            <p class="login-demo-label">{{ 'login.demo_hint' | t }}</p>
            <div class="login-demo-rows">
              <button type="button" class="login-demo-row" (click)="fillDemo('owner@iron-forge.demo')">
                <span class="login-demo-tag">{{ 'login.demo.staff' | t }}</span>
                <span class="login-demo-email">owner&#64;iron-forge.demo</span>
              </button>
              <button type="button" class="login-demo-row" (click)="fillDemo('member@iron-forge.demo')">
                <span class="login-demo-tag">{{ 'login.demo.member' | t }}</span>
                <span class="login-demo-email">member&#64;iron-forge.demo</span>
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      min-height: 100vh;
      background: var(--bg);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      position: relative;
      /* Subtle radial accent so the page isn't a flat sheet */
      background-image:
        radial-gradient(circle at 0% 0%, color-mix(in srgb, var(--accent) 8%, transparent), transparent 50%),
        radial-gradient(circle at 100% 100%, color-mix(in srgb, var(--accent) 6%, transparent), transparent 50%);
    }
    .login-toolbar {
      position: absolute;
      top: 16px;
      inset-inline-end: 16px;
    }
    .login-card-wrap {
      width: 100%;
      max-width: 440px;
    }
    .login-card {
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      border-radius: var(--radius-xl);
      box-shadow: var(--shadow-lg);
      padding: 36px 32px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .login-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .login-logo {
      width: 44px; height: 44px;
      border-radius: 10px;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
    }
    .login-logo mat-icon { font-size: 24px; height: 24px; width: 24px; }
    .login-brand-name { font-size: 16px; font-weight: 700; color: var(--text); margin: 0; }
    .login-brand-sub  { font-size: 13px; color: var(--text-muted); margin: 0; }

    .login-title-block { margin-top: 4px; }
    .login-title {
      font-size: 26px; font-weight: 700; color: var(--text);
      margin: 0 0 6px;
      letter-spacing: -0.02em;
    }
    .login-subtitle { font-size: 14px; color: var(--text-muted); margin: 0; }

    .login-form { display: flex; flex-direction: column; gap: 16px; }

    /* Input with icons */
    .input-wrap { position: relative; }
    .input-icon {
      position: absolute;
      inset-inline-start: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text-faint);
      font-size: 18px; height: 18px; width: 18px;
      pointer-events: none;
    }
    .input-with-icon { padding-inline-start: 40px; }
    .input-with-trailing { padding-inline-end: 40px; }
    .input-trailing {
      position: absolute;
      inset-inline-end: 8px;
      top: 50%;
      transform: translateY(-50%);
      background: transparent; border: none; cursor: pointer;
      color: var(--text-muted);
      padding: 4px;
      border-radius: 6px;
      display: flex;
    }
    .input-trailing:hover { color: var(--text); background: var(--bg-hover); }
    .input-trailing mat-icon { font-size: 18px; height: 18px; width: 18px; }

    .login-error {
      display: flex; align-items: center; gap: 8px;
      padding: 10px 12px;
      border-radius: var(--radius);
      background: color-mix(in srgb, var(--danger) 10%, transparent);
      color: var(--danger);
      border: 1px solid color-mix(in srgb, var(--danger) 25%, transparent);
      font-size: 13px;
    }
    .login-error mat-icon { font-size: 18px; height: 18px; width: 18px; flex-shrink: 0; }

    .login-submit { width: 100%; margin-top: 4px; }

    .login-demo {
      border-top: 1px solid var(--border);
      padding-top: 20px;
    }
    .login-demo-label {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
      margin: 0 0 10px;
    }
    .login-demo-rows { display: flex; flex-direction: column; gap: 6px; }
    .login-demo-row {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 12px;
      border-radius: var(--radius);
      background: var(--bg-subtle);
      border: 1px solid transparent;
      cursor: pointer;
      transition: all 0.15s;
      font-family: inherit;
    }
    .login-demo-row:hover {
      background: var(--bg-elevated);
      border-color: var(--border);
    }
    .login-demo-tag {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 2px 8px;
      border-radius: 4px;
      background: var(--accent-soft);
      color: var(--accent-text);
    }
    .login-demo-email {
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--text);
    }
  `],
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private i18n = inject(I18nService);

  loading = signal(false);
  errorMsg = signal<string | null>(null);
  showPassword = signal(false);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  togglePassword(): void { this.showPassword.update(v => !v); }

  fillDemo(email: string): void {
    this.form.patchValue({ email, password: 'ChangeMe!2024' });
  }

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.errorMsg.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate([this.landingRoute()]);
      },
      error: (err) => {
        this.loading.set(false);
        const status = err?.status;
        // Translated via the i18n service since these are dynamic. The
        // server-provided detail (when present) is shown verbatim because
        // it's already localized server-side via Accept-Language.
        if (status === 401) this.errorMsg.set(this.i18n.t('login.error_invalid'));
        else if (status === 423) this.errorMsg.set(this.i18n.t('login.error_locked'));
        else this.errorMsg.set(err?.error?.detail || this.i18n.t('login.error_generic'));
      },
    });
  }

  /** Members go to portal; everyone else to staff dashboard. */
  private landingRoute(): string {
    const roles = this.auth.user()?.roles ?? [];
    const memberOnly = roles.includes('MEMBER') &&
      !roles.some(r => ['GYM_OWNER', 'GYM_STAFF', 'TRAINER', 'SUPER_ADMIN'].includes(r));
    return memberOnly ? '/portal' : '/dashboard';
  }
}
