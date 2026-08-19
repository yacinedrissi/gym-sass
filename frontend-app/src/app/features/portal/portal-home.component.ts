import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MeApi, WhoAmIResponse } from '@core/services/me.api';
import { Booking } from '@core/services/class.api';
import { Subscription, Invoice } from '@core/models/models';
import { I18nService } from '@core/i18n/i18n.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'app-portal-home',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="portal-page">

      <!-- Greeting -->
      <header class="portal-greeting">
        <h1 class="portal-greeting-title">
          {{ 'portal.greeting' | t:{ name: me()?.firstName ?? '' } }}
        </h1>
        <p class="portal-greeting-sub">{{ today() }}</p>
      </header>

      @if (loading()) {
        <div class="loading-block"><mat-spinner diameter="32"></mat-spinner></div>
      } @else {

        <!-- Membership card -->
        @if (activeSubscription(); as sub) {
          <div class="membership-card">
            <div class="membership-card-bg"></div>
            <div class="membership-card-content">
              <p class="membership-label">{{ 'portal.membership' | t }}</p>
              <p class="membership-status">{{ ('status.' + sub.status.toLowerCase()) | t }}</p>
              @if (sub.endDate) {
                <p class="membership-end">{{ sub.endDate }}</p>
              }
            </div>
            <mat-icon class="membership-icon">verified</mat-icon>
          </div>
        }

        <!-- Next class -->
        <section class="card portal-section">
          <div class="card-header">
            <p class="card-title">{{ 'portal.next_class' | t }}</p>
          </div>
          <div class="card-body">
            @if (nextBooking(); as nb) {
              <div class="next-class">
                <div class="next-class-info">
                  <p class="next-class-name">{{ nb.className }}</p>
                  <p class="next-class-time">
                    {{ formatDateTime(nb.startsAt!) }}
                    @if (nb.room) { · {{ nb.room }} }
                  </p>
                  @if (nb.status === 'WAITLISTED') {
                    <span class="pill pill-warning">
                      Waitlist · #{{ nb.waitlistPosition }}
                    </span>
                  }
                </div>
                <a routerLink="/portal/classes" class="btn btn-icon">
                  <mat-icon class="rtl-flip">arrow_forward</mat-icon>
                </a>
              </div>
            } @else {
              <div class="empty-block">
                <mat-icon>event_note</mat-icon>
                <p class="empty-title">{{ 'portal.no_bookings' | t }}</p>
                <a routerLink="/portal/classes" class="btn btn-primary btn-sm">
                  <mat-icon>add</mat-icon>
                  <span>{{ 'portal.book_class' | t }}</span>
                </a>
              </div>
            }
          </div>
        </section>

        <!-- Quick actions -->
        <section class="quick-grid">
          <a routerLink="/portal/body" class="quick-card">
            <div class="quick-card-icon">
              <mat-icon>monitoring</mat-icon>
            </div>
            <div>
              <p class="quick-card-title">{{ 'portal.progress' | t }}</p>
              <p class="quick-card-sub">{{ 'portal.progress.sub' | t }}</p>
            </div>
            <mat-icon class="quick-card-arrow rtl-flip">chevron_right</mat-icon>
          </a>
          <a routerLink="/portal/bills" class="quick-card">
            <div class="quick-card-icon">
              <mat-icon>receipt_long</mat-icon>
            </div>
            <div>
              <p class="quick-card-title">{{ 'portal.invoices' | t }}</p>
              <p class="quick-card-sub">
                @if (unpaidCount() > 0) {
                  {{ 'portal.invoices.unpaid' | t:{count: unpaidCount()} }}
                } @else {
                  {{ 'portal.invoices.all_paid' | t }}
                }
              </p>
            </div>
            <mat-icon class="quick-card-arrow rtl-flip">chevron_right</mat-icon>
          </a>
        </section>

        <!-- Upcoming list -->
        @if (bookings().length > 1) {
          <section class="card portal-section">
            <div class="card-header">
              <p class="card-title">{{ 'portal.upcoming' | t }}</p>
            </div>
            <div class="upcoming-list">
              @for (b of bookings(); track b.id) {
                <div class="upcoming-row">
                  <div>
                    <p class="upcoming-name">{{ b.className }}</p>
                    <p class="upcoming-time">{{ formatDateTime(b.startsAt!) }}</p>
                  </div>
                  @if (b.status === 'WAITLISTED') {
                    <span class="pill pill-warning">{{ 'portal.waitlist' | t }}</span>
                  } @else {
                    <span class="pill pill-success">{{ 'portal.confirmed' | t }}</span>
                  }
                </div>
              }
            </div>
          </section>
        }
      }
    </div>
  `,
  styles: [`
    .portal-page { padding: 24px 20px; }
    @media (max-width: 768px) { .portal-page { padding: 16px; } }

    .portal-greeting { margin-bottom: 24px; }
    .portal-greeting-title {
      font-size: 28px; font-weight: 700; color: var(--text);
      margin: 0 0 4px;
      letter-spacing: -0.02em;
    }
    .portal-greeting-sub {
      font-size: 14px; color: var(--text-muted); margin: 0;
      text-transform: capitalize;
    }

    .loading-block { display: flex; justify-content: center; padding: 60px 0; }

    /* Membership card with subtle gradient */
    .membership-card {
      position: relative;
      padding: 24px;
      border-radius: var(--radius-xl);
      background: var(--accent);
      color: var(--text-on-accent);
      overflow: hidden;
      margin-bottom: 16px;
      box-shadow: var(--shadow);
    }
    .membership-card-bg {
      position: absolute;
      top: -40px; right: -40px;
      width: 180px; height: 180px;
      background: radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 70%);
      pointer-events: none;
    }
    html[dir="rtl"] .membership-card-bg { right: auto; left: -40px; }
    .membership-card-content { position: relative; }
    .membership-label {
      font-size: 11px; font-weight: 600; text-transform: uppercase;
      letter-spacing: 0.08em; opacity: 0.8;
      margin: 0 0 6px;
    }
    .membership-status {
      font-size: 28px; font-weight: 700; margin: 0;
      letter-spacing: -0.02em;
    }
    .membership-end {
      font-size: 13px; opacity: 0.85; margin: 4px 0 0;
    }
    .membership-icon {
      position: absolute;
      top: 24px;
      inset-inline-end: 24px;
      font-size: 28px; height: 28px; width: 28px;
      opacity: 0.5;
    }

    .portal-section { margin-bottom: 16px; }

    /* Next class */
    .next-class {
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    .next-class-name {
      font-size: 18px; font-weight: 600; color: var(--text); margin: 0;
    }
    .next-class-time {
      font-size: 13px; color: var(--text-muted); margin: 4px 0 8px;
    }

    .empty-block {
      display: flex; flex-direction: column; align-items: center; gap: 12px;
      padding: 24px 0;
    }
    .empty-block > mat-icon {
      font-size: 36px; height: 36px; width: 36px;
      color: var(--text-faint);
    }
    .empty-title { font-size: 14px; color: var(--text-muted); margin: 0; }

    /* Quick action cards */
    .quick-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 16px;
    }
    @media (max-width: 600px) {
      .quick-grid { grid-template-columns: 1fr; }
    }
    .quick-card {
      display: flex; align-items: center; gap: 14px;
      padding: 16px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      text-decoration: none;
      color: var(--text);
      transition: all 0.15s;
    }
    .quick-card:hover {
      border-color: var(--accent);
      box-shadow: var(--shadow-sm);
    }
    .quick-card-icon {
      width: 40px; height: 40px;
      border-radius: 10px;
      background: var(--accent-soft);
      color: var(--accent-text);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .quick-card-icon mat-icon { font-size: 20px; height: 20px; width: 20px; }
    .quick-card-title {
      font-size: 14px; font-weight: 600; color: var(--text); margin: 0;
    }
    .quick-card-sub {
      font-size: 12px; color: var(--text-muted); margin: 2px 0 0;
    }
    .quick-card-arrow {
      margin-inline-start: auto;
      color: var(--text-muted);
      font-size: 18px; height: 18px; width: 18px;
    }

    /* Upcoming list */
    .upcoming-list { display: flex; flex-direction: column; }
    .upcoming-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 20px;
      border-top: 1px solid var(--border);
    }
    .upcoming-row:first-child { border-top: none; }
    .upcoming-name { font-size: 14px; font-weight: 500; color: var(--text); margin: 0; }
    .upcoming-time { font-size: 12px; color: var(--text-muted); margin: 2px 0 0; }
  `],
})
export class PortalHomeComponent implements OnInit {
  private api = inject(MeApi);
  i18n = inject(I18nService);

  loading = signal(true);
  me = signal<WhoAmIResponse | null>(null);
  subscriptions = signal<Subscription[]>([]);
  bookings = signal<Booking[]>([]);
  invoices = signal<Invoice[]>([]);

  today = computed(() =>
    new Date().toLocaleDateString(this.i18n.lang(), {
      weekday: 'long', month: 'long', day: 'numeric',
    })
  );

  activeSubscription = computed(() =>
    this.subscriptions().find(s => s.status === 'ACTIVE' || s.status === 'TRIALING')
  );

  nextBooking = computed(() => this.bookings()[0] ?? null);

  unpaidCount = computed(() =>
    this.invoices().filter(i => i.status === 'OPEN' || i.status === 'PARTIALLY_PAID').length
  );

  ngOnInit(): void {
    let pending = 4;
    const done = () => { if (--pending === 0) this.loading.set(false); };
    this.api.whoami().subscribe({ next: v => { this.me.set(v); done(); }, error: done });
    this.api.subscriptions().subscribe({ next: v => { this.subscriptions.set(v); done(); }, error: done });
    this.api.bookings().subscribe({ next: v => { this.bookings.set(v); done(); }, error: done });
    this.api.invoices().subscribe({ next: v => { this.invoices.set(v); done(); }, error: done });
  }

  formatDateTime(s: string): string {
    return new Date(s).toLocaleString(this.i18n.lang(), {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }
}
