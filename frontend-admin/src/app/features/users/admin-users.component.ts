import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { debounceTime, Subject } from 'rxjs';
import { AdminUserApi } from '@core/services/user.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { AdminGymApi } from '@core/services/admin.api';
import { Page, User } from '@core/models/models';
import { AdminUserCreateDialog } from './admin-user-create.dialog';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule,
            MatPaginatorModule, MatDialogModule, MatMenuModule, TranslatePipe],
  template: `
    <div class="px-8 py-8 max-w-[1500px] mx-auto">
      <header class="flex items-end justify-between mb-6">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--warning)]">// SYSTEM USERS</p>
          <h1 class="font-mono text-4xl tracking-tight">USERS</h1>
          <p class="text-sm font-mono text-[var(--text-faint)] mt-1">
            {{ data()?.totalElements ?? 0 }} accounts across all tenants
          </p>
        </div>
        <button class="btn btn-primary flex items-center gap-2" (click)="openCreate()">
          <mat-icon>person_add</mat-icon>
          <span>NEW USER</span>
        </button>
      </header>

      <div class="card mb-1 flex items-center">
        <mat-icon class="ml-4 text-[var(--text-faint)]">search</mat-icon>
        <input
          type="text"
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
          placeholder="search by email, name..."
          class="flex-1 px-4 py-3 outline-none bg-transparent text-sm font-mono">
      </div>

      @if (loading()) {
        <div class="flex justify-center py-20"><mat-spinner diameter="40"></mat-spinner></div>
      } @else if (data(); as page) {
        <table class="tbl">
          <thead>
            <tr>
              <th>{{ "common.email" | t }}</th>
              <th>{{ "common.name" | t }}</th>
              <th>{{ 'admin.col.tenant' | t }}</th>
              <th>{{ "users.col.roles" | t }}</th>
              <th>{{ "common.status" | t }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (u of page.content; track u.id) {
              <tr>
                <td class="font-mono">{{ u.email }}</td>
                <td>{{ u.firstName }} {{ u.lastName }}</td>
                <td class="font-mono text-xs">{{ tenantLabel(u.tenantId) }}</td>
                <td>
                  <div class="flex flex-wrap gap-1">
                    @for (r of u.roles; track r) {
                      <span class="badge">{{ r.replace('_', ' ') }}</span>
                    }
                  </div>
                </td>
                <td>
                  @if (u.enabled) {
                    <span class="flex items-center gap-2"><span class="dot dot-green"></span>ENABLED</span>
                  } @else {
                    <span class="flex items-center gap-2"><span class="dot dot-red"></span>DISABLED</span>
                  }
                </td>
                <td class="text-right">
                  <button [matMenuTriggerFor]="m" class="text-[var(--text-faint)] hover:text-[var(--warning)]">
                    <mat-icon>more_horiz</mat-icon>
                  </button>
                  <mat-menu #m="matMenu" xPosition="before">
                    <button mat-menu-item (click)="toggle(u)">
                      <mat-icon>{{ u.enabled ? 'block' : 'check_circle' }}</mat-icon>
                      <span>{{ u.enabled ? 'Disable' : 'Enable' }}</span>
                    </button>
                  </mat-menu>
                </td>
              </tr>
            }
          </tbody>
        </table>
        <mat-paginator [length]="page.totalElements" [pageSize]="page.size"
                       [pageIndex]="page.number" [pageSizeOptions]="[20,50,100]"
                       (page)="onPage($event)"
                       class="card border-t-0"></mat-paginator>
      }
    </div>
  `,
})
export class AdminUsersComponent implements OnInit {
  private api = inject(AdminUserApi);
  private gymApi = inject(AdminGymApi);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);

  data = signal<Page<User> | null>(null);
  loading = signal(true);
  search = signal('');
  pageIndex = signal(0);
  pageSize = signal(20);
  tenantNames = signal<Map<string, string>>(new Map());

  private trigger = new Subject<string>();

  ngOnInit(): void {
    this.trigger.pipe(debounceTime(300)).subscribe(() => this.load());
    // Preload tenant names for label rendering
    this.gymApi.list({ size: 200 }).subscribe(p => {
      const m = new Map<string, string>();
      for (const g of p.content) m.set(g.id, g.name);
      this.tenantNames.set(m);
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list({ page: this.pageIndex(), size: this.pageSize(), search: this.search() })
      .subscribe({
        next: p => { this.data.set(p); this.loading.set(false); },
        error: () => this.loading.set(false),
      });
  }

  onSearch(v: string): void { this.search.set(v); this.pageIndex.set(0); this.trigger.next(v); }
  onPage(e: PageEvent): void { this.pageIndex.set(e.pageIndex); this.pageSize.set(e.pageSize); this.load(); }

  tenantLabel(tenantId?: string): string {
    if (!tenantId) return '— PLATFORM —';
    return this.tenantNames().get(tenantId) ?? tenantId.substring(0, 8);
  }

  toggle(u: User): void {
    this.api.update(u.id, { enabled: !u.enabled }).subscribe(() => {
      this.snack.open(u.enabled ? 'Disabled.' : 'Enabled.', 'OK', { duration: 2500 });
      this.load();
    });
  }

  openCreate(): void {
    this.dialog.open(AdminUserCreateDialog, { width: '560px' })
      .afterClosed().subscribe(saved => { if (saved) this.load(); });
  }
}
