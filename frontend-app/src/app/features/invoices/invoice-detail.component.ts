import { Component, OnInit, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { InvoiceApi } from '@core/services/invoice.api';
import { Invoice, InvoiceStatus } from '@core/models/models';
import { RecordPaymentDialog } from './record-payment.dialog';
import { ConfirmService } from '../../shared/dialogs/confirm.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'app-invoice-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule,
            MatDialogModule, MatMenuModule, TranslatePipe],
  template: `
    @if (loading()) {
      <div class="flex justify-center py-32"><mat-spinner diameter="40"></mat-spinner></div>
    } @else if (invoice(); as inv) {
      <div class="p-8 max-w-[1100px] mx-auto">

        <a routerLink="/invoices" class="inline-flex items-center gap-2 text-sm font-mono uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--accent)] mb-6">
          <mat-icon class="text-base">arrow_back</mat-icon>
          <span>{{ 'invoices.back' | t }}</span>
        </a>

        <!-- Hero -->
        <div class="bg-[var(--text)] text-[var(--bg-elevated)] p-8 mb-1 relative overflow-hidden">
          <div class="absolute -right-12 -top-12 w-40 h-40 border-[16px] border-[var(--accent)] opacity-20 rotate-12"></div>

          <div class="flex items-start justify-between relative z-10 gap-6">
            <div>
              <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">
                // {{ statusLabel(inv.status) }}
              </p>
              <h1 class="font-bold text-5xl">{{ inv.invoiceNumber }}</h1>
              <div class="flex flex-wrap gap-6 mt-4 text-sm text-[var(--border)]">
                <span class="flex items-center gap-2">
                  <mat-icon class="text-base">event</mat-icon>
                  Issued {{ inv.issuedAt }}
                </span>
                @if (inv.dueAt) {
                  <span class="flex items-center gap-2">
                    <mat-icon class="text-base">schedule</mat-icon>
                    Due {{ inv.dueAt }}
                  </span>
                }
                <span class="flex items-center gap-2">
                  <mat-icon class="text-base">language</mat-icon>
                  {{ localeName(inv.locale) }}
                </span>
                <span class="flex items-center gap-2 font-mono">
                  @if (inv.source === 'STRIPE_AUTO') {
                    <mat-icon class="text-base">bolt</mat-icon> STRIPE
                  } @else {
                    <mat-icon class="text-base">edit_note</mat-icon> MANUAL
                  }
                </span>
              </div>
            </div>

            <div class="text-right">
              <p class="text-xs font-mono uppercase tracking-widest text-[var(--border)] opacity-70 mb-1">Total</p>
              <p class="font-semibold tracking-tight text-5xl text-[var(--success)]">
                {{ formatMoney(inv.total, inv.currency) }}
              </p>
              @if (inv.amountPaid > 0) {
                <p class="font-mono text-xs mt-2 text-[var(--border)]">
                  PAID: {{ formatMoney(inv.amountPaid, inv.currency) }}
                </p>
              }
              @if (inv.total > inv.amountPaid) {
                <p class="font-mono text-xs text-[var(--accent)]">
                  DUE: {{ formatMoney(inv.total - inv.amountPaid, inv.currency) }}
                </p>
              }
            </div>
          </div>

          <!-- Action buttons -->
          <div class="flex flex-wrap gap-3 mt-6 relative z-10">
            <button class="btn btn-primary flex items-center gap-2" (click)="downloadPdf()" [disabled]="downloading()">
              @if (downloading()) {
                <mat-spinner diameter="14"></mat-spinner>
              } @else {
                <mat-icon>picture_as_pdf</mat-icon>
              }
              <span>{{ 'invoice.download_pdf' | t }}</span>
            </button>

            @if (inv.status === 'DRAFT') {
              <button class="btn" style="background:var(--success);color:var(--text)" (click)="issue()">
                <mat-icon>send</mat-icon>
                <span class="ml-1">{{ 'invoice.issue' | t }}</span>
              </button>
              <a [routerLink]="['/invoices', inv.id, 'edit']" class="btn" style="background:var(--border-strong);color:var(--bg-elevated)">
                <mat-icon>edit</mat-icon>
                <span class="ml-1">{{ 'common.edit' | t }}</span>
              </a>
            }
            @if (inv.status === 'OPEN' || inv.status === 'PARTIALLY_PAID') {
              <button class="btn" style="background:var(--success);color:var(--text)" (click)="recordPayment()">
                <mat-icon>payments</mat-icon>
                <span class="ml-1">{{ 'record_payment.title' | t }}</span>
              </button>
            }

            <button [matMenuTriggerFor]="more" class="btn" style="background:var(--border-strong);color:var(--bg-elevated)">
              <mat-icon>more_horiz</mat-icon>
            </button>
            <mat-menu #more="matMenu">
              @if (inv.status !== 'PAID' && inv.status !== 'VOID') {
                <button mat-menu-item (click)="voidInvoice()">
                  <mat-icon>block</mat-icon><span>{{ 'invoice.action.void' | t }}</span>
                </button>
              }
              @if (inv.status === 'DRAFT') {
                <button mat-menu-item (click)="deleteInvoice()">
                  <mat-icon>delete</mat-icon><span>{{ 'invoice.action.delete_draft' | t }}</span>
                </button>
              }
            </mat-menu>
          </div>
        </div>

        <!-- Body grid -->
        <div class="grid lg:grid-cols-3 gap-1">

          <!-- Billed to -->
          <div class="bg-white border border-[var(--border)] p-5 lg:col-span-1">
            <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-3">{{ 'invoices.col.member' | t }}</p>
            <p class="font-medium">{{ inv.billedToName || '—' }}</p>
            @if (inv.billedToAddress) { <p class="text-sm text-[var(--text-muted)] mt-1">{{ inv.billedToAddress }}</p> }
            @if (inv.billedToEmail) { <p class="text-sm font-mono text-[var(--text-muted)] mt-1">{{ inv.billedToEmail }}</p> }
            @if (inv.billedToTaxId) {
              <p class="text-xs font-mono text-[var(--text-muted)] mt-2">
                <span class="uppercase tracking-widest">Tax ID:</span> {{ inv.billedToTaxId }}
              </p>
            }
          </div>

          <!-- Line items -->
          <div class="bg-white border border-[var(--border)] lg:col-span-2">
            <div class="px-5 py-3 border-b border-[var(--border)]">
              <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)]">{{ 'invoice.line_items' | t }}</p>
            </div>
            <table class="data-table">
              <thead>
                <tr>
                  <th>{{ 'invoice.col.description' | t }}</th>
                  <th class="text-right">Qty</th>
                  <th class="text-right">Unit</th>
                  <th class="text-right">Tax</th>
                  <th class="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                @for (li of inv.lineItems; track li.id) {
                  <tr>
                    <td>{{ li.description }}</td>
                    <td class="text-right font-mono">{{ li.quantity }}</td>
                    <td class="text-right font-mono">{{ formatMoney(li.unitPrice, inv.currency) }}</td>
                    <td class="text-right font-mono text-xs">{{ li.taxRate ? li.taxRate + '%' : '—' }}</td>
                    <td class="text-right font-mono font-semibold">{{ formatMoney(li.lineTotal!, inv.currency) }}</td>
                  </tr>
                }
              </tbody>
            </table>
            <div class="px-5 py-4 space-y-1 font-mono text-sm bg-[var(--border)]">
              <div class="flex justify-between">
                <span class="text-[var(--text-muted)]">{{ 'invoice.subtotal' | t }}</span>
                <span>{{ formatMoney(inv.subtotal, inv.currency) }}</span>
              </div>
              @if (inv.tax > 0) {
                <div class="flex justify-between">
                  <span class="text-[var(--text-muted)]">{{ 'invoice.tax' | t }}</span>
                  <span>{{ formatMoney(inv.tax, inv.currency) }}</span>
                </div>
              }
              @if (inv.discount > 0) {
                <div class="flex justify-between">
                  <span class="text-[var(--text-muted)]">{{ 'invoice.discount' | t }}</span>
                  <span>-{{ formatMoney(inv.discount, inv.currency) }}</span>
                </div>
              }
              <div class="flex justify-between border-t border-[var(--text)] pt-2 mt-2 font-semibold tracking-tight text-lg">
                <span>TOTAL</span>
                <span>{{ formatMoney(inv.total, inv.currency) }}</span>
              </div>
            </div>
          </div>

          @if (inv.notes || inv.terms) {
            <div class="bg-white border border-[var(--border)] p-5 lg:col-span-3 grid md:grid-cols-2 gap-6">
              @if (inv.notes) {
                <div>
                  <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-2">Notes</p>
                  <p class="text-sm whitespace-pre-line">{{ inv.notes }}</p>
                </div>
              }
              @if (inv.terms) {
                <div>
                  <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-2">Terms</p>
                  <p class="text-sm whitespace-pre-line">{{ inv.terms }}</p>
                </div>
              }
            </div>
          }

        </div>
      </div>
    }
  `,
})
export class InvoiceDetailComponent implements OnInit {
  id = input.required<string>();

  private api = inject(InvoiceApi);

  private confirm = inject(ConfirmService);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private router = inject(Router);

  invoice = signal<Invoice | null>(null);
  loading = signal(true);
  downloading = signal(false);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.get(this.id()).subscribe({
      next: i => { this.invoice.set(i); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  downloadPdf(): void {
    const inv = this.invoice();
    if (!inv) return;
    this.downloading.set(true);
    this.api.pdf(inv.id).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${inv.invoiceNumber}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        this.downloading.set(false);
      },
      error: () => {
        this.downloading.set(false);
        this.snack.open('Failed to download PDF.', 'OK', { duration: 3000 });
      },
    });
  }

  async issue(): Promise<void> {
    const ok = await this.confirm.warn({
      title: 'Issue this invoice?',
      message: 'Once issued, the invoice can no longer be edited. Members will be able to view and pay it. This cannot be undone.',
      confirmLabel: 'Issue invoice',
    });
    if (!ok) return;
    this.api.issue(this.id()).subscribe(() => {
      this.snack.open('Invoice issued.', 'OK', { duration: 2500 });
      this.load();
    });
  }

  recordPayment(): void {
    const inv = this.invoice();
    if (!inv) return;
    this.dialog.open(RecordPaymentDialog, {
      width: '480px',
      data: { invoice: inv },
    }).afterClosed().subscribe(saved => { if (saved) this.load(); });
  }

  async voidInvoice(): Promise<void> {
    const ok = await this.confirm.warn({ title: 'Void this invoice?', message: 'It can no longer be paid. The amount will not appear in revenue reports.', confirmLabel: 'Void invoice' });
    if (!ok) return;
    this.api.voidInvoice(this.id()).subscribe(() => {
      this.snack.open('Invoice voided.', 'OK', { duration: 2500 });
      this.load();
    });
  }

  async deleteInvoice(): Promise<void> {
    const ok = await this.confirm.danger({ title: 'Delete this draft invoice?', message: 'Drafts can be deleted permanently. This cannot be undone.', confirmLabel: 'Delete draft' });
    if (!ok) return;
    this.api.delete(this.id()).subscribe(() => {
      this.snack.open('Draft deleted.', 'OK', { duration: 2500 });
      this.router.navigate(['/invoices']);
    });
  }

  formatMoney(v: number, c: string): string {
    return v.toFixed(2) + ' ' + c;
  }

  statusLabel(s: InvoiceStatus): string { return s.replace('_', ' '); }

  localeName(l: string): string {
    return { en: 'English', fr: 'Français', ar: 'العربية' }[l] ?? l;
  }
}
