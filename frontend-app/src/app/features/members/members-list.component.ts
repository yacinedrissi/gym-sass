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
import { MemberApi } from '@core/services/member.api';
import { Member, Page } from '@core/models/models';
import { CreateMemberDialog } from './create-member.dialog';
import { SubscribeMemberDialog } from './subscribe-member.dialog';
import { ConfirmService } from '../../shared/dialogs/confirm.service';

@Component({
  selector: 'app-members-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule,
            MatProgressSpinnerModule, MatPaginatorModule, MatDialogModule,
            MatMenuModule],
  template: `
    <div class="p-8 max-w-[1400px] mx-auto">

      <header class="flex items-end justify-between mb-8">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">// Operations</p>
          <h1 class="font-bold text-5xl">MEMBERS.</h1>
          <p class="text-sm font-mono text-[var(--text-muted)] mt-2">
            {{ data()?.totalElements ?? 0 }} on the roster
          </p>
        </div>
        <button class="btn btn-primary flex items-center gap-3" (click)="openCreate()">
          <mat-icon>person_add</mat-icon>
          <span>Add Member</span>
        </button>
      </header>

      <!-- Search bar -->
      <div class="bg-white border border-[var(--border)] flex items-center mb-1">
        <mat-icon class="ml-4 text-[var(--text-muted)]">search</mat-icon>
        <input
          type="text"
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
          placeholder="Search by name, email, or member code..."
          class="flex-1 px-4 py-4 outline-none bg-transparent text-sm font-mono">
        @if (search()) {
          <button (click)="clearSearch()" class="px-4 text-[var(--text-muted)] hover:text-[var(--accent)]">
            <mat-icon>close</mat-icon>
          </button>
        }
      </div>

      <!-- Table -->
      @if (loading()) {
        <div class="flex justify-center py-20">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else if (data(); as page) {
        @if (page.content.length === 0) {
          <div class="bg-white border border-[var(--border)] py-20 text-center">
            <mat-icon class="text-6xl text-[var(--text-muted)] opacity-40">person_off</mat-icon>
            <p class="mt-4 font-semibold tracking-tight text-2xl">NO MEMBERS YET</p>
            <p class="text-sm text-[var(--text-muted)] mt-2">Add your first member to get started.</p>
          </div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Contact</th>
                <th>Joined</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (m of page.content; track m.id) {
                <tr class="cursor-pointer" [routerLink]="['/members', m.id]">
                  <td class="font-mono text-xs text-[var(--text-muted)]">{{ m.memberCode }}</td>
                  <td class="font-medium">
                    <div class="flex items-center gap-3">
                      <div class="w-9 h-9 bg-[var(--text)] text-[var(--bg-elevated)] flex items-center justify-center font-semibold tracking-tight text-sm">
                        {{ initials(m) }}
                      </div>
                      <div>
                        <div>{{ m.firstName }} {{ m.lastName }}</div>
                      </div>
                    </div>
                  </td>
                  <td class="text-[var(--text-muted)]">
                    <div>{{ m.email || '—' }}</div>
                    <div class="text-xs font-mono">{{ m.phone || '' }}</div>
                  </td>
                  <td class="font-mono text-xs">{{ m.joinedAt }}</td>
                  <td>
                    <span class="pill" [ngClass]="statusClass(m.status)">{{ m.status }}</span>
                  </td>
                  <td class="text-right" (click)="$event.stopPropagation(); $event.preventDefault()">
                    <button class="btn btn-ghost btn-icon" [matMenuTriggerFor]="rowMenu"
                            [matMenuTriggerData]="{ m: m }" aria-label="Actions">
                      <mat-icon>more_horiz</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          <!-- Shared menu — Material reuses the same template via context -->
          <mat-menu #rowMenu="matMenu" xPosition="before">
            <ng-template matMenuContent let-m="m">
              <button mat-menu-item [routerLink]="['/members', m.id]">
                <mat-icon>visibility</mat-icon><span>View details</span>
              </button>
              <button mat-menu-item (click)="openSubscribe(m)">
                <mat-icon>card_membership</mat-icon><span>Assign plan / renew</span>
              </button>
              @if (m.status === 'ACTIVE') {
                <button mat-menu-item (click)="suspend(m)">
                  <mat-icon>pause_circle</mat-icon><span>Suspend</span>
                </button>
              } @else if (m.status === 'SUSPENDED' || m.status === 'INACTIVE') {
                <button mat-menu-item (click)="activate(m)">
                  <mat-icon>play_circle</mat-icon><span>Reactivate</span>
                </button>
              }
              <button mat-menu-item (click)="confirmDelete(m)" class="!text-[var(--danger)]">
                <mat-icon class="!text-[var(--danger)]">delete_outline</mat-icon>
                <span>Delete</span>
              </button>
            </ng-template>
          </mat-menu>

          <mat-paginator
            [length]="page.totalElements"
            [pageSize]="page.size"
            [pageIndex]="page.number"
            [pageSizeOptions]="[10, 20, 50, 100]"
            (page)="onPage($event)"
            class="bg-white border-t-0 border border-[var(--border)]">
          </mat-paginator>
        }
      }
    </div>
  `,
})
export class MembersListComponent implements OnInit {
  private api = inject(MemberApi);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmService);

  data = signal<Page<Member> | null>(null);
  loading = signal(true);
  search = signal('');
  pageIndex = signal(0);
  pageSize = signal(20);

  private searchTrigger = new Subject<string>();

  ngOnInit(): void {
    this.searchTrigger.pipe(debounceTime(300)).subscribe(() => this.load());
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list({ page: this.pageIndex(), size: this.pageSize(), search: this.search() }).subscribe({
      next: p => { this.data.set(p); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  onSearch(value: string): void {
    this.search.set(value);
    this.pageIndex.set(0);
    this.searchTrigger.next(value);
  }

  clearSearch(): void {
    this.search.set('');
    this.pageIndex.set(0);
    this.load();
  }

  onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
    this.load();
  }

  openCreate(): void {
    this.dialog.open(CreateMemberDialog, {
      width: '720px',
      maxWidth: '95vw',
      autoFocus: 'first-tabbable',
    }).afterClosed().subscribe(created => { if (created) this.load(); });
  }

  openSubscribe(m: Member): void {
    this.dialog.open(SubscribeMemberDialog, {
      width: '640px',
      maxWidth: '95vw',
      data: { member: m },
      autoFocus: false,
    }).afterClosed().subscribe(saved => { if (saved) this.load(); });
  }

  suspend(m: Member): void {
    void this.confirmAndSuspend(m);
  }

  private async confirmAndSuspend(m: Member): Promise<void> {
    const ok = await this.confirm.warn({
      title: 'Suspend this member?',
      itemName: `${m.firstName} ${m.lastName}`,
      message: 'They won\'t be able to check in or use the gym until you reactivate them. No data will be deleted.',
      confirmLabel: 'Suspend',
    });
    if (!ok) return;
    this.api.suspend(m.id).subscribe(() => {
      this.snack.open('Member suspended.', 'OK', { duration: 2000 });
      this.load();
    });
  }

  activate(m: Member): void {
    void this.runActivate(m);
  }

  private async runActivate(m: Member): Promise<void> {
    const ok = await this.confirm.info({
      title: 'Reactivate this member?',
      itemName: `${m.firstName} ${m.lastName}`,
      message: 'They\'ll regain access to the gym immediately. Any active subscriptions resume from where they were paused.',
      confirmLabel: 'Reactivate',
    });
    if (!ok) return;
    this.api.activate(m.id).subscribe(() => {
      this.snack.open('Member reactivated.', 'OK', { duration: 2000 });
      this.load();
    });
  }

  confirmDelete(m: Member): void {
    void this.runDelete(m);
  }

  private async runDelete(m: Member): Promise<void> {
    const ok = await this.confirm.danger({
      title: 'Delete this member?',
      itemName: `${m.firstName} ${m.lastName}`,
      message: 'This cannot be undone. All their data — subscriptions, invoices, check-ins — will be removed.',
      confirmLabel: 'Delete member',
    });
    if (!ok) return;
    this.api.delete(m.id).subscribe(() => {
      this.snack.open('Member deleted.', 'OK', { duration: 2000 });
      this.load();
    });
  }

  initials(m: Member): string {
    return ((m.firstName?.[0] ?? '') + (m.lastName?.[0] ?? '')).toUpperCase();
  }

  statusClass(status: string): string {
    return {
      ACTIVE: 'pill-active',
      INACTIVE: 'pill-inactive',
      SUSPENDED: 'pill-suspended',
      CANCELLED: 'pill-cancelled',
    }[status] ?? 'pill-inactive';
  }
}
