import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MeApi } from '@core/services/me.api';
import { InvoiceApi } from '@core/services/invoice.api';
import { Invoice } from '@core/models/models';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'app-portal-bills',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="max-w-4xl mx-auto p-6">
      <header class="mb-6">
        <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-1">// Billing</p>
        <h1 class="font-bold text-4xl">YOUR INVOICES.</h1>
      </header>

      @if (loading()) {
        <div class="flex justify-center py-12"><mat-spinner diameter="40"></mat-spinner></div>
      } @else if (invoices().length === 0) {
        <div class="bg-white border border-[var(--border)] py-16 text-center">
          <mat-icon class="text-6xl text-[var(--text-muted)] opacity-40">receipt_long</mat-icon>
          <p class="mt-4 font-semibold tracking-tight text-2xl">NO INVOICES YET</p>
          <p class="text-sm font-mono text-[var(--text-muted)] mt-2">
            Once you have a paid plan, your receipts will land here.
          </p>
        </div>
      } @else {
        <!-- Summary tiles -->
        <div class="grid grid-cols-3 gap-1 mb-1">
          <div class="bg-white border border-[var(--border)] p-4">
            <p class="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Total</p>
            <p class="font-semibold tracking-tight text-3xl mt-1">{{ invoices().length }}</p>
          </div>
          <div class="bg-white border border-[var(--border)] p-4">
            <p class="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Outstanding</p>
            <p class="font-semibold tracking-tight text-3xl mt-1"
               [class.text-\\[var\\(--color-blood\\)\\]]="outstanding() > 0">
              {{ outstanding().toFixed(0) }}
            </p>
            <p class="text-[10px] font-mono text-[var(--text-muted)]">{{ currency() }}</p>
          </div>
          <div class="bg-white border border-[var(--border)] p-4">
            <p class="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">{{ 'portal.lifetime_paid' | t }}</p>
            <p class="font-semibold tracking-tight text-3xl mt-1">{{ paidTotal().toFixed(0) }}</p>
            <p class="text-[10px] font-mono text-[var(--text-muted)]">{{ currency() }}</p>
          </div>
        </div>

        <!-- Invoice list -->
        <div class="bg-white border border-[var(--border)] divide-y divide-[var(--border)]">
          @for (i of invoices(); track i.id) {
            <div class="p-4 flex items-center gap-4">
              <div class="flex-1 min-w-0">
                <div class="flex items-baseline gap-2 flex-wrap">
                  <p class="font-mono font-semibold">{{ i.invoiceNumber }}</p>
                  <span class="pill text-[10px]" [ngClass]="statusClass(i.status)">{{ i.status }}</span>
                  @if (isOverdue(i)) {
                    <span class="pill pill-suspended text-[10px]">OVERDUE</span>
                  }
                </div>
                <p class="text-xs font-mono text-[var(--text-muted)] mt-1">
                  Issued {{ i.issuedAt }}
                  @if (i.dueAt) { · Due {{ i.dueAt }} }
                </p>
              </div>
              <div class="text-right">
                <p class="font-semibold tracking-tight text-xl">{{ i.total.toFixed(2) }}</p>
                <p class="text-[10px] font-mono text-[var(--text-muted)]">{{ i.currency }}</p>
              </div>
              <button class="btn text-xs flex items-center gap-1"
                      (click)="downloadPdf(i)" [disabled]="downloading() === i.id">
                @if (downloading() === i.id) {
                  <mat-spinner diameter="14"></mat-spinner>
                } @else {
                  <mat-icon class="text-base">download</mat-icon>
                }
                <span>PDF</span>
              </button>
              @if ((i.status === 'OPEN' || i.status === 'PARTIALLY_PAID') && stripeEnabled()) {
                <a class="btn btn-primary text-xs flex items-center gap-1"
                   [routerLink]="['/portal/bills', i.id, 'pay']">
                  <mat-icon class="text-base">credit_card</mat-icon>
                  <span>{{ 'portal.pay_online' | t }}</span>
                </a>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class PortalBillsComponent implements OnInit {
  private meApi = inject(MeApi);
  private invoiceApi = inject(InvoiceApi);
  private snack = inject(MatSnackBar);

  loading = signal(true);
  invoices = signal<Invoice[]>([]);
  downloading = signal<string | null>(null);
  /** True when the gym has Stripe configured for online payments. Drives
   *  whether the "Pay online" button shows up next to OPEN invoices. */
  stripeEnabled = signal(false);

  outstanding = computed(() =>
    this.invoices()
      // Anything not PAID/VOID/UNCOLLECTIBLE still owes money. Overdue is a
      // derived state (OPEN/PARTIALLY_PAID past dueAt) — not a separate status,
      // so we don't filter on it; the same dollars are still outstanding.
      .filter(i => i.status === 'OPEN' || i.status === 'PARTIALLY_PAID')
      .reduce((sum, i) => sum + (i.total - i.amountPaid), 0)
  );

  paidTotal = computed(() =>
    this.invoices()
      .filter(i => i.status === 'PAID')
      .reduce((sum, i) => sum + i.total, 0)
  );

  currency = computed(() => this.invoices()[0]?.currency ?? 'USD');

  /** True when an OPEN/PARTIALLY_PAID invoice's dueAt is in the past. */
  isOverdue(i: Invoice): boolean {
    if (i.status !== 'OPEN' && i.status !== 'PARTIALLY_PAID') return false;
    return !!i.dueAt && new Date(i.dueAt).getTime() < Date.now();
  }

  ngOnInit(): void {
    // Fetch invoices + payment config in parallel — both are needed to
    // render correctly. Payment config tells us whether to show the "Pay
    // online" button at all.
    this.meApi.invoices().subscribe({
      next: list => {
        const sorted = [...list].sort((a, b) =>
          new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime()
        );
        this.invoices.set(sorted);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
    this.invoiceApi.paymentConfig().subscribe({
      next: cfg => this.stripeEnabled.set(cfg.stripeEnabled),
      // Silently fall back to "no online payment" when the endpoint fails —
      // the user can still download PDFs and pay at the desk.
      error: () => this.stripeEnabled.set(false),
    });
  }

  downloadPdf(i: Invoice): void {
    this.downloading.set(i.id);
    this.invoiceApi.pdf(i.id).subscribe({
      next: blob => {
        this.downloading.set(null);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${i.invoiceNumber}.pdf`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => {
        this.downloading.set(null);
        this.snack.open('Could not download invoice.', 'OK', { duration: 3000 });
      },
    });
  }

  statusClass(s: string): string {
    return ({
      PAID: 'pill-active',
      OPEN: 'pill-inactive',
      PARTIALLY_PAID: 'pill-inactive',
      VOID: 'pill-cancelled',
      UNCOLLECTIBLE: 'pill-cancelled',
      DRAFT: 'pill-inactive',
    } as Record<string, string>)[s] ?? 'pill-inactive';
  }
}
