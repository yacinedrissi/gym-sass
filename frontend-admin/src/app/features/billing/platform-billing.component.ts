import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Page } from '@core/models/models';
import { AdminGymApi, Gym } from '@core/services/admin.api';
import { PlatformBillingApi, PlatformInvoice, PlatformInvoiceStatus } from '@core/services/platform-billing.api';
import { ConfirmService } from '../../shared/dialogs/confirm.service';
import { IssueInvoiceDialog } from './issue-invoice.dialog';

@Component({
  selector: 'app-platform-billing',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule, MatProgressSpinnerModule,
    MatPaginatorModule, MatSelectModule, MatFormFieldModule,
    MatDialogModule, MatMenuModule, TranslatePipe],
  template: `
    <div class="px-8 py-8 max-w-[1500px] mx-auto">
      <header class="flex items-end justify-between mb-6">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--warning)]">// REVENUE_OPS</p>
          <h1 class="font-mono text-4xl tracking-tight">PLATFORM BILLING</h1>
          <p class="text-sm font-mono text-[var(--text-faint)] mt-1">
            What you're charging the gyms. Auto-suspend after 7 days past due.
          </p>
        </div>
        <div class="flex gap-2">
          <button class="btn flex items-center gap-2" (click)="runJob()" [disabled]="running()">
            @if (running()) { <mat-spinner diameter="14"></mat-spinner> }
            <mat-icon class="text-base">play_arrow</mat-icon>
            <span>RUN CHECK NOW</span>
          </button>
          <button class="btn btn-primary flex items-center gap-2" (click)="openIssue()">
            <mat-icon>add</mat-icon>
            <span>ISSUE INVOICE</span>
          </button>
        </div>
      </header>

      <!-- Billing health summary across tenants -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-1 mb-1">
        @for (tile of summaryTiles(); track tile.label) {
          <div class="card p-4">
            <p class="font-mono text-[10px] uppercase tracking-widest text-[var(--text-faint)]">{{ tile.label }}</p>
            <p class="font-semibold tracking-tight text-3xl mt-1" [style.color]="tile.color">{{ tile.value }}</p>
            @if (tile.sub) { <p class="text-xs font-mono text-[var(--text-faint)] mt-1">{{ tile.sub }}</p> }
          </div>
        }
      </div>

      <!-- Tenant billing table -->
      <div class="card mb-6">
        <div class="card-title">
          <mat-icon class="text-base">business</mat-icon>
          <span>TENANT BILLING STATUS</span>
        </div>
        @if (loadingGyms()) {
          <div class="flex justify-center py-8"><mat-spinner diameter="32"></mat-spinner></div>
        } @else {
          <table class="tbl">
            <thead>
              <tr>
                <th>{{ 'admin.col.gym' | t }}</th>
                <th>{{ "common.status" | t }}</th>
                <th class="text-right">Monthly fee</th>
                <th>{{ 'admin.col.last_payment' | t }}</th>
                <th>{{ 'admin.col.next_due' | t }}</th>
                <th class="text-right">Days late</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (g of gyms(); track g.id) {
                <tr [routerLink]="['/gyms', g.id]" class="cursor-pointer">
                  <td class="font-medium">{{ g.name }}</td>
                  <td>
                    <span class="flex items-center gap-2">
                      <span class="dot" [class.dot-green]="g.status === 'ACTIVE'"
                            [class.dot-red]="g.status === 'SUSPENDED' || g.status === 'PAST_DUE'"></span>
                      <span class="badge" [ngClass]="statusBadge(g.status)">{{ g.status }}</span>
                    </span>
                  </td>
                  <td class="text-right font-mono">
                    {{ g.platformMonthlyFee ? g.platformMonthlyFee.toFixed(2) + ' ' + (g.currency || 'USD') : '—' }}
                  </td>
                  <td class="font-mono text-xs">{{ g.lastPaymentAt ? formatDate(g.lastPaymentAt) : 'never' }}</td>
                  <td class="font-mono text-xs">{{ g.nextPaymentDueAt || '—' }}</td>
                  <td class="text-right font-mono"
                      [style.color]="daysLate(g) > 7 ? 'var(--danger)' : daysLate(g) > 0 ? 'var(--warning)' : 'var(--text-faint)'">
                    {{ daysLate(g) > 0 ? daysLate(g) : '—' }}
                  </td>
                  <td class="text-right">
                    <button [matMenuTriggerFor]="m" (click)="$event.stopPropagation()"
                            class="text-[var(--text-faint)] hover:text-[var(--warning)]">
                      <mat-icon>more_horiz</mat-icon>
                    </button>
                    <mat-menu #m="matMenu" xPosition="before">
                      <button mat-menu-item (click)="issueFor(g)">
                        <mat-icon>receipt</mat-icon><span>{{ 'admin.issue_invoice' | t }}</span>
                      </button>
                    </mat-menu>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>

      <!-- Invoice list -->
      <div class="card">
        <div class="card-title flex items-center justify-between">
          <span class="flex items-center gap-2">
            <mat-icon class="text-base">receipt_long</mat-icon>
            ALL INVOICES
          </span>
          <select [(ngModel)]="statusFilter" (change)="loadInvoices()"
                  class="bg-transparent border border-[var(--border)] px-2 py-1 text-xs font-mono">
            <option [ngValue]="undefined">ALL</option>
            <option value="OPEN">OPEN</option>
            <option value="OVERDUE">OVERDUE</option>
            <option value="PAID">PAID</option>
            <option value="VOID">VOID</option>
          </select>
        </div>
        @if (loadingInvoices()) {
          <div class="flex justify-center py-8"><mat-spinner diameter="32"></mat-spinner></div>
        } @else if (invoices(); as p) {
          @if (p.content.length === 0) {
            <div class="py-12 text-center text-[var(--text-faint)] font-mono text-sm">
              NO INVOICES MATCH THIS FILTER
            </div>
          } @else {
            <table class="tbl">
              <thead>
                <tr>
                  <th>{{ 'invoices.col.number' | t }}</th>
                  <th>{{ 'admin.col.gym' | t }}</th>
                  <th>{{ 'admin.col.period' | t }}</th>
                  <th>{{ 'invoices.col.issued' | t }}</th>
                  <th>{{ 'invoices.col.due' | t }}</th>
                  <th class="text-right">Amount</th>
                  <th>{{ "common.status" | t }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (i of p.content; track i.id) {
                  <tr>
                    <td class="font-mono font-semibold">{{ i.invoiceNumber }}</td>
                    <td class="font-mono text-xs">{{ gymName(i.gymId) }}</td>
                    <td class="font-mono text-xs">{{ i.periodStart }} → {{ i.periodEnd }}</td>
                    <td class="font-mono text-xs">{{ i.issuedAt }}</td>
                    <td class="font-mono text-xs"
                        [style.color]="isPastDue(i) ? 'var(--danger)' : 'inherit'">
                      {{ i.dueAt }}
                    </td>
                    <td class="text-right font-mono">{{ i.amount.toFixed(2) }} {{ i.currency }}</td>
                    <td><span class="badge" [ngClass]="invStatusBadge(i.status)">{{ i.status }}</span></td>
                    <td class="text-right">
                      @if (i.status === 'OPEN' || i.status === 'OVERDUE') {
                        <button (click)="markPaid(i)" class="text-[var(--success)] hover:underline text-xs font-mono">
                          MARK PAID
                        </button>
                      } @else if (i.status === 'PAID') {
                        <span class="text-[var(--text-faint)] text-xs font-mono">{{  formatDate(i.paidAt!) }}</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
            <mat-paginator [length]="p.totalElements" [pageSize]="p.size" [pageIndex]="p.number"
                           [pageSizeOptions]="[20, 50, 100]" (page)="onPage($event)"></mat-paginator>
          }
        }
      </div>
    </div>
  `,
})
export class PlatformBillingComponent implements OnInit {
  private api = inject(PlatformBillingApi);
  private confirm = inject(ConfirmService);
  private gymApi = inject(AdminGymApi);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);

  gyms = signal<Gym[]>([]);
  invoices = signal<Page<PlatformInvoice> | null>(null);
  loadingGyms = signal(true);
  loadingInvoices = signal(true);
  running = signal(false);
  pageIndex = signal(0);
  pageSize = signal(20);
  statusFilter?: PlatformInvoiceStatus;

  ngOnInit(): void {
    this.loadGyms();
    this.loadInvoices();
  }

  loadGyms(): void {
    this.loadingGyms.set(true);
    this.gymApi.list({ size: 100 }).subscribe({
      next: p => { this.gyms.set(p.content); this.loadingGyms.set(false); },
      error: () => this.loadingGyms.set(false),
    });
  }

  loadInvoices(): void {
    this.loadingInvoices.set(true);
    this.api.list({
      page: this.pageIndex(), size: this.pageSize(), status: this.statusFilter,
    }).subscribe({
      next: p => { this.invoices.set(p); this.loadingInvoices.set(false); },
      error: () => this.loadingInvoices.set(false),
    });
  }

  onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex); this.pageSize.set(e.pageSize); this.loadInvoices();
  }

  runJob(): void {
    this.running.set(true);
    this.api.runDailyCheck().subscribe({
      next: () => {
        this.running.set(false);
        this.snack.open('Billing check complete.', 'OK', { duration: 2500 });
        this.loadGyms();
        this.loadInvoices();
      },
      error: () => this.running.set(false),
    });
  }

  openIssue(): void {
    this.dialog.open(IssueInvoiceDialog, {
      width: '560px',
      data: { gyms: this.gyms() },
    }).afterClosed().subscribe(saved => {
      if (saved) { this.loadInvoices(); this.loadGyms(); }
    });
  }

  issueFor(g: Gym): void {
    this.dialog.open(IssueInvoiceDialog, {
      width: '560px',
      data: { gyms: this.gyms(), preselectGymId: g.id },
    }).afterClosed().subscribe(saved => {
      if (saved) { this.loadInvoices(); this.loadGyms(); }
    });
  }

  async markPaid(i: PlatformInvoice): Promise<void> {
    const ok = await this.confirm.info({ title: 'Mark this invoice as paid?', itemName: i.invoiceNumber, message: 'The gym will be marked current and any suspension will be lifted.', confirmLabel: 'Mark paid' });
    if (!ok) return;
    this.api.markPaid(i.id).subscribe(() => {
      this.snack.open('Invoice marked paid.', 'OK', { duration: 2500 });
      this.loadInvoices();
      this.loadGyms();
    });
  }

  // ---- helpers ----------------------------------------------------------

  summaryTiles() {
    const gs = this.gyms();
    const active = gs.filter(g => g.status === 'ACTIVE').length;
    const pastDue = gs.filter(g => g.status === 'PAST_DUE').length;
    const suspended = gs.filter(g => g.status === 'SUSPENDED').length;
    const mrr = gs.filter(g => g.status === 'ACTIVE')
      .reduce((sum, g) => sum + (g.platformMonthlyFee ?? 0), 0);
    return [
      { label: 'ACTIVE TENANTS', value: String(active), color: 'var(--success)' },
      {
        label: 'PAST DUE', value: String(pastDue), color: 'var(--warning)',
        sub: pastDue > 0 ? 'Will auto-suspend at day 7' : undefined
      },
      { label: 'SUSPENDED', value: String(suspended), color: 'var(--danger)' },
      { label: 'MRR', value: mrr.toFixed(0), color: 'var(--text)', sub: 'from active tenants' },
    ];
  }

  daysLate(g: Gym): number {
    if (!g.nextPaymentDueAt) return 0;
    const due = new Date(g.nextPaymentDueAt).getTime();
    const now = Date.now();
    return Math.max(0, Math.floor((now - due) / (1000 * 60 * 60 * 24)));
  }

  isPastDue(i: PlatformInvoice): boolean {
    if (i.status !== 'OPEN') return false;
    return new Date(i.dueAt).getTime() < Date.now();
  }

  formatDate(s: string): string {
    return new Date(s).toLocaleDateString();
  }

  gymName(id: string): string {
    return this.gyms().find(g => g.id === id)?.name ?? id.substring(0, 8);
  }

  statusBadge(s: string): string {
    return {
      ACTIVE: 'badge-active',
      TRIAL: 'badge-trial',
      PAST_DUE: 'badge-past-due',
      SUSPENDED: 'badge-suspended',
      CANCELLED: 'badge-cancelled',
    }[s] ?? '';
  }

  invStatusBadge(s: PlatformInvoiceStatus): string {
    return {
      OPEN: 'badge-trial',
      PAID: 'badge-active',
      OVERDUE: 'badge-past-due',
      VOID: 'badge-cancelled',
    }[s];
  }
}
