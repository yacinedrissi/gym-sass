import { Component, AfterViewInit, ElementRef, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { InvoiceApi } from '@core/services/invoice.api';
import { firstValueFrom } from 'rxjs';
import { Invoice } from '@core/models/models';
import { TranslatePipe } from '@core/i18n/translate.pipe';

declare const Stripe: any;  // global from https://js.stripe.com/v3/ (loaded in index.html)

/**
 * Member-facing "pay invoice online" page.
 *
 * <p>Flow:
 * 1. Read the invoice id from the route, fetch the invoice + payment-config in parallel.
 * 2. If Stripe isn't configured, show a friendly message + redirect link to the bills page.
 * 3. Otherwise: POST /invoices/:id/pay-online to get a {@code clientSecret}.
 * 4. Mount the Stripe Payment Element with that secret.
 * 5. On submit, call {@code stripe.confirmPayment()} which redirects back to
 *    {@code /portal/bills/:id/paid} where we show the success state. The webhook
 *    has already updated the invoice on the backend by then.
 */
@Component({
  selector: 'app-portal-pay',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="page">
      <header class="page-header">
        <a [routerLink]="['/portal/bills']" class="back-link">
          <mat-icon class="rtl-flip">arrow_back</mat-icon>
          <span>{{ 'portal.back_to_bills' | t }}</span>
        </a>
      </header>

      @if (loading()) {
        <div class="state state-loading">
          <mat-spinner diameter="36"></mat-spinner>
          <p>Loading payment form…</p>
        </div>
      } @else if (errorMessage()) {
        <div class="state state-error card">
          <mat-icon>error_outline</mat-icon>
          <h2>Couldn't open the payment form</h2>
          <p>{{ errorMessage() }}</p>
          <a [routerLink]="['/portal/bills']" class="btn btn-primary">
            <span>{{ 'portal.back_to_bills' | t }}</span>
          </a>
        </div>
      } @else if (succeeded()) {
        <div class="state state-success card">
          <mat-icon>check_circle</mat-icon>
          <h2>Payment received!</h2>
          <p>Thanks. Your invoice <strong>{{ invoiceNumber() }}</strong> is paid in full.</p>
          <a [routerLink]="['/portal/bills']" class="btn btn-primary">
            <span>{{ 'portal.back_to_bills' | t }}</span>
          </a>
        </div>
      } @else if (invoice()) {
        <article class="card pay-card">
          <header class="pay-head">
            <p class="pay-eyebrow">Invoice {{ invoice()!.invoiceNumber }}</p>
            <p class="pay-amount">
              <span class="pay-amount-num">{{ invoice()!.total - invoice()!.amountPaid }}</span>
              <span class="pay-amount-cur">{{ invoice()!.currency }}</span>
            </p>
            <p class="pay-billed-to">Billed to {{ invoice()!.billedToName }}</p>
          </header>

          <div class="pay-divider"></div>

          <form class="pay-form" (submit)="onSubmit($event)">
            <!-- Stripe Elements mounts here -->
            <div #paymentElement class="stripe-element"></div>

            @if (stripeError()) {
              <div class="stripe-error">
                <mat-icon>error_outline</mat-icon>
                <span>{{ stripeError() }}</span>
              </div>
            }

            <button type="submit"
                    class="btn btn-primary btn-lg btn-full"
                    [disabled]="!ready() || submitting()">
              @if (submitting()) {
                <mat-spinner diameter="16"></mat-spinner>
                <span>Processing…</span>
              } @else {
                <mat-icon>lock</mat-icon>
                <span>Pay {{ invoice()!.total - invoice()!.amountPaid }} {{ invoice()!.currency }}</span>
              }
            </button>

            <p class="pay-secure">
              <mat-icon>shield</mat-icon>
              <span>{{ 'portal.secure_payment' | t }}</span>
            </p>
          </form>
        </article>
      }
    </div>
  `,
  styles: [`
    .page { padding: 20px 16px; max-width: 540px; margin: 0 auto; }

    .page-header { margin-bottom: 16px; }
    .back-link {
      display: inline-flex; align-items: center; gap: 4px;
      font-size: 13px; color: var(--text-muted);
      text-decoration: none;
    }
    .back-link:hover { color: var(--text); }
    .back-link mat-icon { font-size: 18px; height: 18px; width: 18px; }

    /* States */
    .state {
      display: flex; flex-direction: column; align-items: center; gap: 12px;
      padding: 60px 24px;
      text-align: center;
    }
    .state-loading p { font-size: 14px; color: var(--text-muted); margin: 0; }

    .state-error mat-icon, .state-success mat-icon {
      font-size: 48px; height: 48px; width: 48px;
    }
    .state-error mat-icon { color: var(--danger); }
    .state-success mat-icon { color: var(--success); }

    .state h2 { font-size: 20px; font-weight: 700; margin: 0;
                letter-spacing: -0.01em; color: var(--text); }
    .state p { font-size: 14px; color: var(--text-muted); margin: 0;
               max-width: 360px; line-height: 1.5; }

    /* Payment card */
    .pay-card { padding: 24px; }

    .pay-head { text-align: center; padding-bottom: 16px; }
    .pay-eyebrow {
      font-size: 11px; color: var(--text-muted);
      text-transform: uppercase; letter-spacing: 0.05em;
      margin: 0;
    }
    .pay-amount {
      display: inline-flex; align-items: baseline; gap: 6px;
      margin: 6px 0 4px;
    }
    .pay-amount-num {
      font-size: 40px; font-weight: 700; color: var(--text);
      letter-spacing: -0.02em; font-variant-numeric: tabular-nums;
    }
    .pay-amount-cur { font-size: 16px; color: var(--text-muted); font-weight: 500; }
    .pay-billed-to { font-size: 12px; color: var(--text-muted); margin: 0; }

    .pay-divider { height: 1px; background: var(--border); margin: 8px 0 24px; }

    .pay-form { display: flex; flex-direction: column; gap: 18px; }

    /* Stripe Elements wrapper. Stripe mounts its own iframe inside; we just
       give it a styled box around it. */
    .stripe-element { min-height: 280px; }

    .stripe-error {
      display: flex; align-items: flex-start; gap: 8px;
      padding: 10px 12px;
      background: color-mix(in srgb, var(--danger) 10%, transparent);
      color: var(--danger);
      border-radius: var(--radius);
      font-size: 13px;
      line-height: 1.4;
    }
    .stripe-error mat-icon { font-size: 18px; height: 18px; width: 18px; flex-shrink: 0; }

    .btn-full { width: 100%; justify-content: center; }

    .pay-secure {
      display: flex; align-items: center; justify-content: center; gap: 6px;
      font-size: 12px; color: var(--text-muted);
      margin: 0;
    }
    .pay-secure mat-icon { font-size: 14px; height: 14px; width: 14px; color: var(--success); }
  `],
})
export class PortalPayComponent implements AfterViewInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private invoiceApi = inject(InvoiceApi);
  private snack = inject(MatSnackBar);

  @ViewChild('paymentElement', { static: false }) paymentElementRef!: ElementRef<HTMLDivElement>;

  loading = signal(true);
  ready = signal(false);
  submitting = signal(false);
  succeeded = signal(false);
  errorMessage = signal<string | null>(null);
  stripeError = signal<string | null>(null);
  invoice = signal<Invoice | null>(null);
  invoiceNumber = signal<string>('');

  /** Stripe + Elements instances created once and reused. */
  private stripe: any | null = null;
  private elements: any | null = null;

  async ngAfterViewInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) { this.errorMessage.set('No invoice specified.'); this.loading.set(false); return; }

    // Read ?paid=1 — Stripe redirects here with status query params after confirmPayment
    const params = this.route.snapshot.queryParamMap;
    if (params.get('payment_intent') && params.get('redirect_status') === 'succeeded') {
      // Webhook should have already marked the invoice paid; show success state
      this.invoiceNumber.set(params.get('invoice') ?? '');
      this.succeeded.set(true);
      this.loading.set(false);
      return;
    }

    try {
      // Read both in parallel — small win on slow connections
      const [config, inv] = await Promise.all([
        firstValueFrom(this.invoiceApi.paymentConfig()),
        firstValueFrom(this.invoiceApi.get(id)),
      ]);

      this.invoice.set(inv);
      this.invoiceNumber.set(inv.invoiceNumber);

      if (!config.stripeEnabled || !config.publishableKey) {
        this.errorMessage.set(
          'Online payments aren\'t configured for this gym yet. Pay at the desk and ask staff to mark the invoice paid.',
        );
        this.loading.set(false);
        return;
      }

      // Get a PaymentIntent client_secret and mount Elements
      const intent = await firstValueFrom(this.invoiceApi.payOnline(id));

      // Stripe global must be present (loaded in index.html). Defensive check
      // because if the script blocked or got blocked by an extension, mounting
      // would throw a confusing TypeError.
      if (typeof Stripe === 'undefined') {
        this.errorMessage.set('Could not load the secure payment library. Please disable any ad blockers and reload.');
        this.loading.set(false);
        return;
      }

      this.stripe = Stripe(config.publishableKey);
      this.elements = this.stripe.elements({
        clientSecret: intent.clientSecret,
        appearance: this.elementsAppearance(),
      });
      const paymentEl = this.elements.create('payment', { layout: 'tabs' });
      this.loading.set(false);
      // Defer mount until paymentElementRef is in the DOM (it appears once loading() flips)
      setTimeout(() => {
        if (this.paymentElementRef) {
          paymentEl.mount(this.paymentElementRef.nativeElement);
          paymentEl.on('ready', () => this.ready.set(true));
          paymentEl.on('change', (ev: any) => {
            this.stripeError.set(ev.error?.message ?? null);
          });
        }
      }, 0);

    } catch (err: any) {
      this.loading.set(false);
      this.errorMessage.set(
        err?.error?.detail || err?.error?.message ||
        'Could not open payment form. Please try again.',
      );
    }
  }

  ngOnDestroy(): void {
    // Stripe Elements clean themselves up when their container is removed;
    // nothing more to do.
  }

  async onSubmit(e: Event): Promise<void> {
    e.preventDefault();
    if (!this.stripe || !this.elements) return;
    this.submitting.set(true);
    this.stripeError.set(null);

    const inv = this.invoice();
    const returnUrl = window.location.origin + window.location.pathname
      + `?invoice=${encodeURIComponent(inv?.invoiceNumber ?? '')}`;

    try {
      const { error } = await this.stripe.confirmPayment({
        elements: this.elements,
        confirmParams: { return_url: returnUrl },
      });
      // If we get here, confirmPayment didn't redirect — that means it failed
      // synchronously (validation, declined card, etc.). Display the error
      // inline and let the user try again.
      if (error) {
        this.stripeError.set(error.message ?? 'Payment failed. Please try again.');
        this.submitting.set(false);
      }
      // On success Stripe redirects to return_url and we never reach this point.
    } catch (err: any) {
      this.stripeError.set(err?.message ?? 'Payment failed. Please try again.');
      this.submitting.set(false);
    }
  }

  /** Map our app's CSS variables to Stripe Elements' appearance API so the
   *  card form blends with the rest of the UI. Stripe doesn't read CSS vars
   *  itself — we have to hand it concrete colors. */
  private elementsAppearance(): any {
    const css = getComputedStyle(document.documentElement);
    const get = (name: string) => css.getPropertyValue(name).trim();
    const isDark = document.documentElement.classList.contains('theme-dark')
                || document.documentElement.classList.contains('theme-midnight');
    return {
      theme: isDark ? 'night' : 'stripe',
      variables: {
        colorPrimary: get('--accent') || (isDark ? '#22c55e' : '#16a34a'),
        colorBackground: get('--bg-elevated') || (isDark ? '#1f2937' : '#ffffff'),
        colorText: get('--text') || (isDark ? '#f9fafb' : '#111827'),
        colorDanger: get('--danger') || '#dc2626',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        borderRadius: '6px',
        spacingUnit: '4px',
      },
    };
  }
}
