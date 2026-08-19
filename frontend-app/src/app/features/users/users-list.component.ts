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
import { UserApi } from '@core/services/user.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { I18nService } from '@core/i18n/i18n.service';
import { Page, Role, User } from '@core/models/models';
import { AuthService } from '@core/auth/auth.service';
import { UserEditDialog } from './user-edit.dialog';
import { ResetPasswordDialog } from './reset-password.dialog';

@Component({
  selector: 'app-users-list',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule,
            MatPaginatorModule, MatDialogModule, MatMenuModule, TranslatePipe],
  template: `
    <div class="p-8 max-w-[1400px] mx-auto">

      <header class="flex items-end justify-between mb-8">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">// {{ 'users.section_label' | t }}</p>
          <h1 class="font-bold text-5xl">{{ 'users.heading' | t }}</h1>
          <p class="text-sm font-mono text-[var(--text-muted)] mt-2">
            {{ 'users.count' | t:{count: data()?.totalElements ?? 0} }}
          </p>
        </div>
        <button class="btn btn-primary flex items-center gap-3" (click)="openCreate()">
          <mat-icon>person_add</mat-icon>
          <span>{{ "users.new_user" | t }}</span>
        </button>
      </header>

      <!-- Search -->
      <div class="bg-white border border-[var(--border)] flex items-center mb-1">
        <mat-icon class="ml-4 text-[var(--text-muted)]">search</mat-icon>
        <input
          type="text"
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
          [placeholder]="'users.search' | t"
          class="flex-1 px-4 py-4 outline-none bg-transparent text-sm font-mono">
        @if (search()) {
          <button (click)="clearSearch()" class="px-4 text-[var(--text-muted)] hover:text-[var(--accent)]"
                  [attr.aria-label]="'common.close' | t">
            <mat-icon>close</mat-icon>
          </button>
        }
      </div>

      @if (loading()) {
        <div class="flex justify-center py-20"><mat-spinner diameter="40"></mat-spinner></div>
      } @else if (data(); as page) {
        @if (page.content.length === 0) {
          <div class="bg-white border border-[var(--border)] py-20 text-center">
            <mat-icon class="text-6xl text-[var(--text-muted)] opacity-40">person_off</mat-icon>
            <p class="mt-4 font-semibold tracking-tight text-2xl">{{ 'users.empty.heading' | t }}</p>
          </div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ "common.name" | t }}</th>
                <th>{{ "common.email" | t }}</th>
                <th>{{ "users.col.roles" | t }}</th>
                <th>{{ "users.col.last_login" | t }}</th>
                <th>{{ "common.status" | t }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (u of page.content; track u.id) {
                <tr>
                  <td class="font-medium">
                    <div class="flex items-center gap-3">
                      <div class="w-9 h-9 bg-[var(--text)] text-[var(--bg-elevated)] flex items-center justify-center font-semibold tracking-tight text-sm">
                        {{ initials(u) }}
                      </div>
                      <div>
                        <div>{{ u.firstName }} {{ u.lastName }}</div>
                        @if (u.id === me()?.id) {
                          <div class="text-[10px] font-mono uppercase tracking-widest text-[var(--accent)]">{{ 'common.you' | t }}</div>
                        }
                      </div>
                    </div>
                  </td>
                  <td class="font-mono text-xs text-[var(--text-muted)]">{{ u.email }}</td>
                  <td>
                    <div class="flex flex-wrap gap-1">
                      @for (r of u.roles; track r) {
                        <span class="pill" [ngClass]="roleClass(r)">{{ ('role.' + r) | t }}</span>
                      }
                    </div>
                  </td>
                  <td class="font-mono text-xs">{{ u.lastLoginAt ? formatDate(u.lastLoginAt) : '—' }}</td>
                  <td>
                    @if (u.enabled) {
                      <span class="pill pill-active">{{ 'users.status.enabled' | t }}</span>
                    } @else {
                      <span class="pill pill-suspended">{{ 'users.status.disabled' | t }}</span>
                    }
                  </td>
                  <td class="text-right">
                    <button [matMenuTriggerFor]="m" class="text-[var(--text-muted)] hover:text-[var(--text)]">
                      <mat-icon>more_horiz</mat-icon>
                    </button>
                    <mat-menu #m="matMenu" xPosition="before">
                      <button mat-menu-item (click)="edit(u)">
                        <mat-icon>edit</mat-icon><span>{{ "common.edit" | t }}</span>
                      </button>
                      <button mat-menu-item (click)="resetPassword(u)">
                        <mat-icon>vpn_key</mat-icon><span>{{ "users.action.reset_password" | t }}</span>
                      </button>
                      @if (u.id !== me()?.id) {
                        @if (u.enabled) {
                          <button mat-menu-item (click)="toggle(u)">
                            <mat-icon>block</mat-icon><span>{{ "common.disable" | t }}</span>
                          </button>
                        } @else {
                          <button mat-menu-item (click)="toggle(u)">
                            <mat-icon>check_circle</mat-icon><span>{{ "common.enable" | t }}</span>
                          </button>
                        }
                      }
                    </mat-menu>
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
export class UsersListComponent implements OnInit {
  private api = inject(UserApi);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private auth = inject(AuthService);
  private i18n = inject(I18nService);

  data = signal<Page<User> | null>(null);
  loading = signal(true);
  search = signal('');
  pageIndex = signal(0);
  pageSize = signal(20);
  me = () => this.auth.user();

  private trigger = new Subject<string>();

  ngOnInit(): void {
    this.trigger.pipe(debounceTime(300)).subscribe(() => this.load());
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
  clearSearch(): void { this.search.set(''); this.pageIndex.set(0); this.load(); }
  onPage(e: PageEvent): void { this.pageIndex.set(e.pageIndex); this.pageSize.set(e.pageSize); this.load(); }

  openCreate(): void {
    this.dialog.open(UserEditDialog, { width: '560px', data: { user: null } })
      .afterClosed().subscribe(saved => { if (saved) this.load(); });
  }

  edit(u: User): void {
    this.dialog.open(UserEditDialog, { width: '560px', data: { user: u } })
      .afterClosed().subscribe(saved => { if (saved) this.load(); });
  }

  resetPassword(u: User): void {
    this.dialog.open(ResetPasswordDialog, { width: '440px', data: { user: u } });
  }

  toggle(u: User): void {
    this.api.update(u.id, { enabled: !u.enabled }).subscribe(() => {
      const msg = u.enabled ? this.i18n.t('users.toast.disabled') : this.i18n.t('users.toast.enabled');
      this.snack.open(msg, this.i18n.t('common.ok'), { duration: 2500 });
      this.load();
    });
  }

  initials(u: User): string {
    return ((u.firstName?.[0] ?? u.email[0]) + (u.lastName?.[0] ?? '')).toUpperCase();
  }

  formatDate(s: string): string {
    return new Date(s).toLocaleDateString();
  }

  roleClass(role: Role): string {
    return {
      SUPER_ADMIN: 'pill-suspended',
      GYM_OWNER: 'pill-active',
      GYM_STAFF: 'pill-active',
      TRAINER: 'pill-inactive',
      MEMBER: 'pill-inactive',
    }[role];
  }
}
