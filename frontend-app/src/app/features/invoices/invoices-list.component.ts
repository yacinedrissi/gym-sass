import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { InvoiceApi } from '@core/services/invoice.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { I18nService } from '@core/i18n/i18n.service';
import { Invoice, InvoiceStatus, Page } from '@core/models/models';

@Component({
  selector: 'app-invoices-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule,
            MatProgressSpinnerModule, MatPaginatorModule,
            MatSelectModule, MatFormFieldModule, TranslatePipe],
  template: `
    <div class="p-8 max-w-[1400px] mx-auto">

      <header class="flex items-end justify-between mb-8">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">// {{ 'invoices.section_label' | t }}</p>
          <h1 class="font-bold text-5xl">{{ 'invoices.heading' | t }}</h1>
          <p class="text-sm font-mono text-[var(--text-muted)] mt-2">
            {{ 'invoices.count' | t:{count: data()?.totalElements ?? 0} }}
          </p>
        </div>
        <a routerLink="/invoices/new" class="btn btn-primary flex items-center gap-3">
          <mat-icon>add</mat-icon>
          <span>{{ 'invoices.new' | t }}</span>
        </a>
      </header>

      <!-- Filter bar -->
      <div class="bg-white border border-[var(--border)] p-4 mb-1 flex flex-wrap gap-4">
        <mat-form-field appearance="outline" class="w-44">
          <mat-label>{{ "common.status" | t }}</mat-label>
          <mat-select [(ngModel)]="statusFilter" (selectionChange)="load()">
            <mat-option [value]="undefined">{{ 'common.all' | t }}</mat-option>
            <mat-option value="DRAFT">{{ 'invoice.status.DRAFT' | t }}</mat-option>
            <mat-option value="OPEN">{{ 'invoice.status.OPEN' | t }}</mat-option>
            <mat-option value="PARTIALLY_PAID">{{ 'invoice.status.PARTIALLY_PAID' | t }}</mat-option>
            <mat-option value="PAID">{{ 'invoice.status.PAID' | t }}</mat-option>
            <mat-option value="VOID">{{ 'invoice.status.VOID' | t }}</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <div class="flex justify-center py-20"><mat-spinner diameter="40"></mat-spinner></div>
      } @else if (data(); as page) {
        @if (page.content.length === 0) {
          <div class="bg-white border border-[var(--border)] py-20 text-center">
            <mat-icon class="text-6xl text-[var(--text-muted)] opacity-40">receipt</mat-icon>
            <p class="mt-4 font-semibold tracking-tight text-2xl">{{ 'invoices.empty.title' | t }}</p>
            <p class="text-sm text-[var(--text-muted)] mt-2">{{ 'invoices.empty.body' | t }}</p>
          </div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ 'invoices.col.number' | t }}</th>
                <th>{{ 'invoices.col.member' | t }}</th>
                <th>{{ 'invoices.col.issued' | t }}</th>
                <th>{{ 'invoices.col.due' | t }}</th>
                <th class="text-right">{{ 'invoices.col.total' | t }}</th>
                <th class="text-right">{{ 'invoices.col.paid' | t }}</th>
                <th>{{ "common.status" | t }}</th>
                <th>{{ 'invoices.col.source' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (i of page.content; track i.id) {
                <tr [routerLink]="['/invoices', i.id]" class="cursor-pointer">
                  <td class="font-mono font-semibold">{{ i.invoiceNumber }}</td>
                  <td>
                    <div>{{ i.billedToName }}</div>
                    <div class="text-xs text-[var(--text-muted)]">{{ i.billedToEmail }}</div>
                  </td>
                  <td class="font-mono text-xs">{{ i.issuedAt }}</td>
                  <td class="font-mono text-xs">{{ i.dueAt || '—' }}</td>
                  <td class="text-right font-mono">{{ formatMoney(i.total, i.currency) }}</td>
                  <td class="text-right font-mono"
                      [class.text-\\[var\\(--color-muted\\)\\]]="i.amountPaid === 0">
                    {{ formatMoney(i.amountPaid, i.currency) }}
                  </td>
                  <td><span class="pill" [ngClass]="statusClass(i.status)">{{ statusLabel(i.status) }}</span></td>
                  <td class="text-xs font-mono">
                    @if (i.source === 'STRIPE_AUTO') {
                      <span class="flex items-center gap-1 text-[var(--text-muted)]">
                        <mat-icon class="text-base">bolt</mat-icon>{{ 'invoices.source.stripe' | t }}
                      </span>
                    } @else {
                      <span class="text-[var(--text-muted)]">{{ 'invoices.source.manual' | t }}</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
          <mat-paginator [length]="page.totalElements" [pageSize]="page.size"
                         [pageIndex]="page.number" [pageSizeOptions]="[10,20,50]"
                         (page)="onPage($event)"
                         class="bg-white border-t-0 border border-[var(--border)]"></mat-paginator>
        }
      }
    </div>
  `,
})
export class InvoicesListComponent implements OnInit {
  private api = inject(InvoiceApi);
  private i18n = inject(I18nService);

  data = signal<Page<Invoice> | null>(null);
  loading = signal(true);
  pageIndex = signal(0);
  pageSize = signal(20);
  statusFilter?: InvoiceStatus;

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.list({
      page: this.pageIndex(), size: this.pageSize(), status: this.statusFilter,
    }).subscribe({
      next: p => { this.data.set(p); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex); this.pageSize.set(e.pageSize); this.load();
  }

  formatMoney(v: number, c: string): string {
    return v.toFixed(2) + ' ' + c;
  }

  /** Localized status label — reads i18n.version() so it re-evaluates on
   *  language switch. */
  statusLabel(s: InvoiceStatus): string {
    this.i18n.version();
    return this.i18n.t('invoice.status.' + s);
  }

  statusClass(s: InvoiceStatus): string {
    return {
      DRAFT: 'pill-inactive',
      OPEN: 'pill-active',
      PARTIALLY_PAID: 'pill-active',
      PAID: 'pill-active',
      VOID: 'pill-cancelled',
      UNCOLLECTIBLE: 'pill-suspended',
    }[s];
  }
}
