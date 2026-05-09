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
import { Invoice, InvoiceStatus, Page } from '@core/models/models';

@Component({
  selector: 'app-invoices-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule,
            MatProgressSpinnerModule, MatPaginatorModule,
            MatSelectModule, MatFormFieldModule],
  template: `
    <div class="p-8 max-w-[1400px] mx-auto">

      <header class="flex items-end justify-between mb-8">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">// Billing</p>
          <h1 class="font-bold text-5xl">INVOICES.</h1>
          <p class="text-sm font-mono text-[var(--text-muted)] mt-2">
            {{ data()?.totalElements ?? 0 }} bills on the books
          </p>
        </div>
        <a routerLink="/invoices/new" class="btn btn-primary flex items-center gap-3">
          <mat-icon>add</mat-icon>
          <span>New Invoice</span>
        </a>
      </header>

      <!-- Filter bar -->
      <div class="bg-white border border-[var(--border)] p-4 mb-1 flex flex-wrap gap-4">
        <mat-form-field appearance="outline" class="w-44">
          <mat-label>Status</mat-label>
          <mat-select [(ngModel)]="statusFilter" (selectionChange)="load()">
            <mat-option [value]="undefined">All</mat-option>
            <mat-option value="DRAFT">Draft</mat-option>
            <mat-option value="OPEN">Open</mat-option>
            <mat-option value="PARTIALLY_PAID">Partially paid</mat-option>
            <mat-option value="PAID">Paid</mat-option>
            <mat-option value="VOID">Void</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <div class="flex justify-center py-20"><mat-spinner diameter="40"></mat-spinner></div>
      } @else if (data(); as page) {
        @if (page.content.length === 0) {
          <div class="bg-white border border-[var(--border)] py-20 text-center">
            <mat-icon class="text-6xl text-[var(--text-muted)] opacity-40">receipt</mat-icon>
            <p class="mt-4 font-semibold tracking-tight text-2xl">NO INVOICES YET</p>
            <p class="text-sm text-[var(--text-muted)] mt-2">Create your first custom bill.</p>
          </div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>Number</th>
                <th>Billed to</th>
                <th>Issued</th>
                <th>Due</th>
                <th class="text-right">Total</th>
                <th class="text-right">Paid</th>
                <th>Status</th>
                <th>Source</th>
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
                        <mat-icon class="text-base">bolt</mat-icon>STRIPE
                      </span>
                    } @else {
                      <span class="text-[var(--text-muted)]">MANUAL</span>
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

  statusLabel(s: InvoiceStatus): string {
    return s.replace('_', ' ');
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
