import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { KioskApi, KioskCheckInResponse } from '@core/services/kiosk.api';
import { ConfirmService } from '../../shared/dialogs/confirm.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { I18nService } from '@core/i18n/i18n.service';

interface KioskState {
  view: 'idle' | 'loading' | 'success' | 'error';
  result?: KioskCheckInResponse;
}

@Component({
  selector: 'app-kiosk',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="kiosk" [attr.data-state]="state().view">

      <!-- Header strip with clock + brand -->
      <header class="kiosk-header">
        <div class="kiosk-brand">
          <mat-icon class="kiosk-brand-icon">fitness_center</mat-icon>
          <div>
            <p class="kiosk-brand-name">{{ tenantSlug() }}</p>
            <p class="kiosk-brand-sub">Welcome — please check in</p>
          </div>
        </div>
        <div class="kiosk-clock">
          <p class="kiosk-time">{{ now() | date:'HH:mm' }}</p>
          <p class="kiosk-date">{{ now() | date:'EEEE, MMMM d' }}</p>
        </div>
      </header>

      <!-- Main viewport — switches between input + result states -->
      <main class="kiosk-stage">

        @switch (state().view) {

          <!-- IDLE: input field -->
          @case ('idle') {
            <div class="kiosk-idle">
              <h1 class="kiosk-h1">{{ 'kiosk.idle.title' | t }}</h1>
              <p class="kiosk-h2">{{ 'kiosk.idle.sub' | t }}</p>

              <form (ngSubmit)="submit()" class="kiosk-form">
                <input
                  #inputRef
                  type="text"
                  [(ngModel)]="code"
                  name="code"
                  class="kiosk-input"
                  placeholder="GM-2025-100001"
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck="false"
                  inputmode="text">
                <button type="submit" class="kiosk-submit" [disabled]="!code.trim()"
                        [attr.aria-label]="'common.continue' | t">
                  <mat-icon>arrow_forward</mat-icon>
                </button>
              </form>

              <div class="kiosk-hint">
                <mat-icon>qr_code_scanner</mat-icon>
                <span>{{ 'kiosk.qr_hint' | t }}</span>
              </div>
            </div>
          }

          <!-- LOADING: spinner -->
          @case ('loading') {
            <div class="kiosk-loading">
              <mat-spinner diameter="80"></mat-spinner>
              <p>{{ 'kiosk.checking' | t }}</p>
            </div>
          }

          <!-- SUCCESS: big welcome -->
          @case ('success') {
            <div class="kiosk-result kiosk-result-ok">
              <div class="kiosk-result-icon">
                <mat-icon>check_circle</mat-icon>
              </div>
              <p class="kiosk-greet">{{ 'kiosk.welcome' | t }}</p>
              <h1 class="kiosk-name">{{ state().result?.memberName }}</h1>
              <p class="kiosk-msg">{{ state().result?.message }}</p>
              @if ((state().result?.todayCheckins ?? 0) > 0) {
                <p class="kiosk-stat" [innerHTML]="'kiosk.checkin_count' | t:{n: state().result?.todayCheckins ?? 0}"></p>
              }
            </div>
          }

          <!-- ERROR: rejection -->
          @case ('error') {
            <div class="kiosk-result kiosk-result-err">
              <div class="kiosk-result-icon">
                <mat-icon>error</mat-icon>
              </div>
              @if (state().result?.memberName) {
                <p class="kiosk-greet">{{ 'kiosk.hello' | t:{name: state().result?.memberName ?? ''} }}</p>
              } @else {
                <p class="kiosk-greet">{{ 'kiosk.hmm' | t }}</p>
              }
              <p class="kiosk-msg-error">{{ state().result?.message }}</p>
            </div>
          }
        }

      </main>

      <!-- Footer with exit -->
      <footer class="kiosk-footer">
        <button class="kiosk-exit" (click)="exit()">
          <mat-icon>logout</mat-icon>
          <span>{{ 'kiosk.exit' | t }}</span>
        </button>
      </footer>
    </div>
  `,
  styles: [`
    /* Kiosk uses its own visual language — fullscreen, big touch targets,
       dark by default for high-contrast at the gym entrance. */
    .kiosk {
      position: fixed;
      inset: 0;
      background: #0a0a0a;
      color: #fafafa;
      display: flex;
      flex-direction: column;
      font-family: var(--font-sans);
      overflow: hidden;
    }
    html[dir="rtl"] .kiosk { font-family: var(--font-arabic); }

    /* Animated background gradient that shifts on success/error */
    .kiosk::before {
      content: '';
      position: absolute;
      inset: 0;
      background:
        radial-gradient(ellipse at 20% 30%, rgba(220, 38, 38, 0.12), transparent 60%),
        radial-gradient(ellipse at 80% 70%, rgba(59, 130, 246, 0.08), transparent 60%);
      transition: opacity 0.4s ease;
      pointer-events: none;
    }
    .kiosk[data-state="success"]::before {
      background: radial-gradient(ellipse at center, rgba(34, 197, 94, 0.25), transparent 60%);
    }
    .kiosk[data-state="error"]::before {
      background: radial-gradient(ellipse at center, rgba(239, 68, 68, 0.25), transparent 60%);
    }

    /* Header */
    .kiosk-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 24px 36px;
      position: relative;
      z-index: 1;
    }
    .kiosk-brand { display: flex; align-items: center; gap: 14px; }
    .kiosk-brand-icon {
      width: 44px; height: 44px;
      font-size: 28px;
      background: rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      padding: 8px;
    }
    .kiosk-brand-name {
      font-size: 18px; font-weight: 700; margin: 0;
      text-transform: capitalize;
    }
    .kiosk-brand-sub { font-size: 13px; color: rgba(255,255,255,0.5); margin: 2px 0 0; }

    .kiosk-clock { text-align: end; font-variant-numeric: tabular-nums; }
    .kiosk-time {
      font-size: 32px; font-weight: 700; margin: 0;
      letter-spacing: -0.02em;
    }
    .kiosk-date { font-size: 13px; color: rgba(255,255,255,0.5); margin: 0; }

    /* Stage — fills remaining space */
    .kiosk-stage {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      position: relative;
      z-index: 1;
    }

    /* Idle layout */
    .kiosk-idle {
      width: 100%;
      max-width: 720px;
      text-align: center;
    }
    .kiosk-h1 {
      font-size: clamp(32px, 6vw, 56px);
      font-weight: 800;
      margin: 0 0 16px;
      letter-spacing: -0.02em;
    }
    .kiosk-h2 {
      font-size: clamp(15px, 2vw, 19px);
      color: rgba(255,255,255,0.5);
      margin: 0 0 48px;
    }

    .kiosk-form {
      display: flex;
      gap: 12px;
      align-items: stretch;
      margin-bottom: 24px;
    }
    .kiosk-input {
      flex: 1;
      background: rgba(255, 255, 255, 0.05);
      border: 2px solid rgba(255, 255, 255, 0.12);
      border-radius: 16px;
      padding: 24px 28px;
      font-size: clamp(20px, 3vw, 28px);
      font-family: var(--font-mono);
      color: #fafafa;
      letter-spacing: 0.04em;
      transition: all 0.2s;
      outline: none;
      text-transform: uppercase;
    }
    .kiosk-input::placeholder { color: rgba(255,255,255,0.25); text-transform: none; }
    .kiosk-input:focus {
      background: rgba(255, 255, 255, 0.1);
      border-color: var(--accent);
      box-shadow: 0 0 0 6px color-mix(in srgb, var(--accent) 25%, transparent);
    }

    .kiosk-submit {
      width: 88px;
      border-radius: 16px;
      border: none;
      background: var(--accent);
      color: white;
      cursor: pointer;
      transition: all 0.2s;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .kiosk-submit mat-icon { font-size: 32px; height: 32px; width: 32px; }
    .kiosk-submit:hover:not(:disabled) {
      background: var(--accent-hover);
      transform: translateY(-2px);
    }
    .kiosk-submit:disabled { opacity: 0.4; cursor: not-allowed; }
    html[dir="rtl"] .kiosk-submit mat-icon { transform: scaleX(-1); }

    .kiosk-hint {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      background: rgba(255,255,255,0.05);
      border-radius: 999px;
      font-size: 13px;
      color: rgba(255,255,255,0.5);
    }
    .kiosk-hint mat-icon { font-size: 16px; height: 16px; width: 16px; }

    /* Loading */
    .kiosk-loading {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
    }
    .kiosk-loading p { font-size: 18px; color: rgba(255,255,255,0.6); }

    /* Result panels — animate in */
    .kiosk-result {
      width: 100%;
      max-width: 720px;
      text-align: center;
      animation: pop-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    @keyframes pop-in {
      from { transform: scale(0.85); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    .kiosk-result-icon {
      display: inline-flex;
      width: 96px; height: 96px;
      border-radius: 50%;
      align-items: center; justify-content: center;
      margin-bottom: 24px;
    }
    .kiosk-result-icon mat-icon {
      font-size: 56px; height: 56px; width: 56px;
    }
    .kiosk-result-ok .kiosk-result-icon {
      background: rgba(34, 197, 94, 0.15);
      color: rgb(34, 197, 94);
    }
    .kiosk-result-err .kiosk-result-icon {
      background: rgba(239, 68, 68, 0.15);
      color: rgb(239, 68, 68);
    }
    .kiosk-greet {
      font-size: clamp(18px, 2.5vw, 26px);
      color: rgba(255,255,255,0.6);
      margin: 0 0 8px;
      font-weight: 500;
    }
    .kiosk-name {
      font-size: clamp(40px, 8vw, 96px);
      font-weight: 800;
      margin: 0 0 24px;
      letter-spacing: -0.03em;
      line-height: 1;
    }
    .kiosk-msg {
      font-size: clamp(16px, 2vw, 22px);
      color: rgba(255,255,255,0.7);
      margin: 0 0 32px;
    }
    .kiosk-msg-error {
      font-size: clamp(18px, 2.5vw, 26px);
      color: rgb(239, 68, 68);
      margin: 0;
      max-width: 600px;
      margin-left: auto; margin-right: auto;
    }
    .kiosk-stat {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 20px;
      background: rgba(255,255,255,0.05);
      border-radius: 999px;
      font-size: 15px;
      color: rgba(255,255,255,0.6);
      margin: 0;
    }
    .kiosk-stat strong { color: var(--accent); font-weight: 700; }

    /* Footer */
    .kiosk-footer {
      padding: 16px 36px;
      display: flex;
      justify-content: flex-end;
      position: relative;
      z-index: 1;
    }
    .kiosk-exit {
      background: transparent;
      border: 1px solid rgba(255,255,255,0.15);
      color: rgba(255,255,255,0.5);
      padding: 8px 16px;
      border-radius: 999px;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s;
      font-family: inherit;
    }
    .kiosk-exit:hover {
      background: rgba(255,255,255,0.05);
      color: rgba(255,255,255,0.9);
    }
    .kiosk-exit mat-icon { font-size: 16px; height: 16px; width: 16px; }

    /* Mobile / portrait tablet adjustments */
    @media (max-width: 768px) {
      .kiosk-header { padding: 16px 20px; }
      .kiosk-clock .kiosk-time { font-size: 22px; }
      .kiosk-clock .kiosk-date { display: none; }
      .kiosk-form { flex-direction: column; }
      .kiosk-submit { width: 100%; padding: 20px; }
    }
  `],
})
export class KioskComponent implements OnInit {
  @ViewChild('inputRef') inputRef?: ElementRef<HTMLInputElement>;
  private api = inject(KioskApi);
  private confirm = inject(ConfirmService);
  private i18n = inject(I18nService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  state = signal<KioskState>({ view: 'idle' });
  code = '';
  now = signal(new Date());
  tenantSlug = signal('iron-forge');

  private clockTimer: any;
  private resetTimer: any;

  ngOnInit(): void {
    // Tenant slug from query param: /kiosk?gym=iron-forge
    const slug = this.route.snapshot.queryParamMap.get('gym');
    if (slug) this.tenantSlug.set(slug);

    // Tick the clock every second
    this.clockTimer = setInterval(() => this.now.set(new Date()), 1000);

    // Auto-focus the input on load
    setTimeout(() => this.inputRef?.nativeElement.focus(), 200);

    // Re-focus if user clicks anywhere — keeps the kiosk responsive to QR scanners
    document.addEventListener('click', this.refocus);
  }

  ngOnDestroy(): void {
    clearInterval(this.clockTimer);
    clearTimeout(this.resetTimer);
    document.removeEventListener('click', this.refocus);
  }

  private refocus = () => {
    if (this.state().view === 'idle' && this.inputRef) {
      setTimeout(() => this.inputRef!.nativeElement.focus(), 50);
    }
  };

  submit(): void {
    const code = this.code.trim();
    if (!code) return;

    this.state.set({ view: 'loading' });
    this.api.checkIn(code, this.tenantSlug()).subscribe({
      next: result => {
        this.state.set({ view: result.success ? 'success' : 'error', result });
        // Auto-reset after 4 seconds
        this.resetTimer = setTimeout(() => this.reset(), 4000);
      },
      error: () => {
        this.state.set({
          view: 'error',
          result: {
            success: false,
            memberName: null,
            memberCode: code,
            memberStatus: null,
            message: 'Connection error. Please try again or see the front desk.',
            checkedInAt: null,
            todayCheckins: 0,
          },
        });
        this.resetTimer = setTimeout(() => this.reset(), 4000);
      },
    });
  }

  reset(): void {
    this.code = '';
    this.state.set({ view: 'idle' });
    setTimeout(() => this.inputRef?.nativeElement.focus(), 100);
  }

  async exit(): Promise<void> {
    const ok = await this.confirm.info({
      title: this.i18n.t('kiosk.exit.title'),
      message: this.i18n.t('kiosk.exit.msg'),
      confirmLabel: this.i18n.t('kiosk.exit.confirm'),
    });
    if (ok) {
      this.router.navigate(['/dashboard']);
    }
  }
}
