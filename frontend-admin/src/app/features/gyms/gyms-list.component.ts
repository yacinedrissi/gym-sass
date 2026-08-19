import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { debounceTime, Subject } from 'rxjs';
import { AdminGymApi, Gym } from '@core/services/admin.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Page } from '@core/models/models';
import { CreateGymDialog } from './create-gym.dialog';
import { ConfirmService } from '../../shared/dialogs/confirm.service';

@Component({
  selector: 'app-gyms-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule,
            MatProgressSpinnerModule, MatPaginatorModule, MatDialogModule, MatMenuModule, TranslatePipe],
  template: `
    <div class="p-8">

      <header class="mb-6 flex items-end justify-between">
        <div>
          <p class="font-mono text-xs text-[var(--text-faint)] tracking-widest mb-1">// TENANTS</p>
          <h1 class="font-semibold tracking-tight text-3xl font-bold text-[var(--text)]">{{ 'admin.tenant_registry' | t }}</h1>
          <p class="font-mono text-sm text-[var(--text-muted)] mt-1">
            <span class="text-[var(--warning)]">{{ data()?.totalElements ?? 0 }}</span> gyms onboarded
          </p>
        </div>
        <button class="btn btn-primary" (click)="openCreate()">
          <mat-icon class="text-base">add</mat-icon>
          <span>{{ 'admin.onboard_tenant' | t }}</span>
        </button>
      </header>

      <!-- Search bar -->
      <div class="card flex items-center mb-1">
        <mat-icon class="ml-4 text-[var(--text-faint)]">search</mat-icon>
        <input
          type="text"
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
          placeholder="grep tenants by name or slug..."
          class="flex-1 px-3 py-3.5 outline-none bg-transparent text-sm font-mono text-[var(--text)]">
        @if (search()) {
          <button (click)="clearSearch()" class="px-4 text-[var(--text-faint)] hover:text-[var(--warning)]">
            <mat-icon class="text-base">close</mat-icon>
          </button>
        }
      </div>

      <!-- Table -->
      <div class="card">
        @if (loading()) {
          <div class="flex justify-center py-20"><mat-spinner diameter="32"></mat-spinner></div>
        } @else if (data(); as page) {
          @if (page.content.length === 0) {
            <div class="py-16 text-center">
              <mat-icon class="text-5xl text-[var(--text-faint)] opacity-30">domain_disabled</mat-icon>
              <p class="font-semibold tracking-tight text-xl mt-4 text-[var(--text-muted)]">NO TENANTS YET</p>
              <p class="font-mono text-xs text-[var(--text-faint)] mt-2">Onboard your first gym to begin.</p>
            </div>
          } @else {
            <table class="tbl">
              <thead>
                <tr>
                  <th>{{ 'admin.col.tenant' | t }}</th>
                  <th>{{ 'admin.col.slug' | t }}</th>
                  <th>{{ 'admin.col.location' | t }}</th>
                  <th>{{ 'common.currency' | t }}</th>
                  <th>{{ 'admin.col.plan' | t }}</th>
                  <th>{{ "common.status" | t }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (g of page.content; track g.id) {
                  <tr>
                    <td class="font-medium" [routerLink]="['/gyms', g.id]" style="cursor:pointer">
                      <div class="flex items-center gap-3">
                        <div class="w-8 h-8 bg-[var(--color-bg-3)] border border-[var(--border)] flex items-center justify-center font-mono text-xs text-[var(--warning)]">
                          {{ initials(g.name) }}
                        </div>
                        <span>{{ g.name }}</span>
                      </div>
                    </td>
                    <td class="font-mono text-xs text-[var(--text-faint)]">{{ g.slug }}</td>
                    <td class="text-[var(--text-muted)] text-xs">
                      {{ g.city || '—' }}{{ g.country ? ', ' + g.country : '' }}
                    </td>
                    <td class="font-mono text-xs">{{ g.currency || '—' }}</td>
                    <td class="font-mono text-xs">{{ g.platformPlan || '—' }}</td>
                    <td><span class="badge" [ngClass]="badgeClass(g.status)">{{ g.status }}</span></td>
                    <td class="text-right">
                      <button [matMenuTriggerFor]="m" class="p-1 hover:text-[var(--warning)]">
                        <mat-icon class="text-base text-[var(--text-faint)]">more_horiz</mat-icon>
                      </button>
                      <mat-menu #m="matMenu" xPosition="before">
                        <button mat-menu-item [routerLink]="['/gyms', g.id]">
                          <mat-icon>visibility</mat-icon>
                          <span>{{ 'common.view_details' | t }}</span>
                        </button>
                        @if (g.status !== 'SUSPENDED') {
                          <button mat-menu-item (click)="suspend(g)">
                            <mat-icon>pause_circle</mat-icon>
                            <span>{{ 'admin.suspend_tenant' | t }}</span>
                          </button>
                        } @else {
                          <button mat-menu-item (click)="activate(g)">
                            <mat-icon>play_circle</mat-icon>
                            <span>{{ 'admin.reactivate_tenant' | t }}</span>
                          </button>
                        }
                      </mat-menu>
                    </td>
                  </tr>
                }
              </tbody>
            </table>

            <mat-paginator
              [length]="page.totalElements"
              [pageSize]="page.size"
              [pageIndex]="page.number"
              [pageSizeOptions]="[10, 20, 50, 100]"
              (page)="onPage($event)">
            </mat-paginator>
          }
        }
      </div>
    </div>
  `,
})
export class GymsListComponent implements OnInit {
  private api = inject(AdminGymApi);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmService);

  data = signal<Page<Gym> | null>(null);
  loading = signal(true);
  search = signal('');
  pageIndex = signal(0);
  pageSize = signal(20);

  private trigger = new Subject<string>();

  ngOnInit(): void {
    this.trigger.pipe(debounceTime(300)).subscribe(() => this.load());
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list({ page: this.pageIndex(), size: this.pageSize(), search: this.search() }).subscribe({
      next: p => { this.data.set(p); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  onSearch(v: string): void { this.search.set(v); this.pageIndex.set(0); this.trigger.next(v); }
  clearSearch(): void { this.search.set(''); this.pageIndex.set(0); this.load(); }
  onPage(e: PageEvent): void { this.pageIndex.set(e.pageIndex); this.pageSize.set(e.pageSize); this.load(); }

  openCreate(): void {
    this.dialog.open(CreateGymDialog, {
      width: '640px',
      maxWidth: '95vw',
      panelClass: 'admin-dialog',
    }).afterClosed().subscribe(created => { if (created) this.load(); });
  }

  suspend(g: Gym): void {
    void this.runSuspend(g);
  }

  private async runSuspend(g: Gym): Promise<void> {
    const ok = await this.confirm.warn({
      title: 'Suspend this gym?',
      itemName: g.name,
      message: 'The gym\'s staff will be locked out and members can\'t use the portal. They\'ll see a "subscription suspended" page until you reactivate.',
      confirmLabel: 'Suspend gym',
    });
    if (!ok) return;
    this.api.suspend(g.id).subscribe(() => {
      this.snack.open(`${g.name} suspended.`, 'OK', { duration: 2500 });
      this.load();
    });
  }

  activate(g: Gym): void {
    void this.runActivate(g);
  }

  private async runActivate(g: Gym): Promise<void> {
    const ok = await this.confirm.info({
      title: 'Reactivate this gym?',
      itemName: g.name,
      message: 'Staff regain access immediately. Members can use the portal again. Billing resumes from where it left off.',
      confirmLabel: 'Reactivate',
    });
    if (!ok) return;
    this.api.activate(g.id).subscribe(() => {
      this.snack.open(`${g.name} reactivated.`, 'OK', { duration: 2500 });
      this.load();
    });
  }

  initials(name: string): string {
    return name.split(' ').slice(0, 2).map(s => s[0]).join('').toUpperCase();
  }

  badgeClass(s: string): string {
    return {
      ACTIVE: 'badge-active',
      TRIAL: 'badge-trial',
      PAST_DUE: 'badge-past-due',
      SUSPENDED: 'badge-suspended',
      CANCELLED: 'badge-cancelled',
    }[s] ?? 'badge-cancelled';
  }
}
