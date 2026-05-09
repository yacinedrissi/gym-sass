import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@core/i18n/translate.pipe';

interface HelpSection {
  icon: string;
  titleKey: string;
  bodyKey: string;
  link?: { path: string; labelKey: string };
}

/**
 * In-app help page — replaces the "video walkthrough" the user originally
 * asked for. Pure text + screenshots-when-we-have-them. Each section is
 * a small, scannable card; the structure mirrors the staff app's nav so
 * a new owner can find what they need fast.
 */
@Component({
  selector: 'app-help',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, TranslatePipe],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'help.title' | t }}</h1>
          <p class="page-sub">{{ 'help.sub' | t }}</p>
        </div>
      </header>

      <!-- Quick-start callout -->
      <section class="card quick-start">
        <div class="quick-start-icon">
          <mat-icon>rocket_launch</mat-icon>
        </div>
        <div>
          <h2 class="quick-start-title">{{ 'help.quickstart.title' | t }}</h2>
          <ol class="quick-start-list">
            <li>{{ 'help.quickstart.step1' | t }}</li>
            <li>{{ 'help.quickstart.step2' | t }}</li>
            <li>{{ 'help.quickstart.step3' | t }}</li>
            <li>{{ 'help.quickstart.step4' | t }}</li>
          </ol>
        </div>
      </section>

      <!-- Feature cards -->
      <div class="help-grid">
        @for (s of sections; track s.titleKey) {
          <section class="card help-card">
            <div class="help-card-icon"><mat-icon>{{ s.icon }}</mat-icon></div>
            <h3 class="help-card-title">{{ s.titleKey | t }}</h3>
            <p class="help-card-body">{{ s.bodyKey | t }}</p>
            @if (s.link) {
              <a [routerLink]="s.link.path" class="help-card-link">
                <span>{{ s.link.labelKey | t }}</span>
                <mat-icon class="rtl-flip">arrow_forward</mat-icon>
              </a>
            }
          </section>
        }
      </div>

      <!-- Contact / feedback -->
      <section class="card contact-card">
        <mat-icon class="contact-icon">support_agent</mat-icon>
        <div>
          <h3 class="contact-title">{{ 'help.contact.title' | t }}</h3>
          <p class="contact-body">{{ 'help.contact.body' | t }}</p>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .page { padding: 24px 32px; max-width: 1100px; margin: 0 auto; }
    @media (max-width: 640px) { .page { padding: 16px; } }

    .page-header { margin-bottom: 24px; }
    .page-title {
      font-size: 26px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .page-sub { font-size: 14px; color: var(--text-muted); margin: 4px 0 0; }

    /* Quick-start banner */
    .quick-start {
      display: flex; gap: 18px; padding: 24px;
      background: var(--accent-soft);
      border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
      margin-bottom: 24px;
    }
    .quick-start-icon {
      width: 48px; height: 48px;
      border-radius: 12px;
      background: var(--accent);
      color: var(--text-on-accent);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .quick-start-icon mat-icon { font-size: 24px; height: 24px; width: 24px; }
    .quick-start-title {
      font-size: 17px; font-weight: 700; color: var(--text); margin: 0 0 10px;
      letter-spacing: -0.01em;
    }
    .quick-start-list {
      margin: 0; padding-inline-start: 20px;
      display: flex; flex-direction: column; gap: 6px;
      color: var(--text); font-size: 14px;
    }

    /* Feature cards */
    .help-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .help-card {
      padding: 20px;
      display: flex; flex-direction: column;
      gap: 12px;
    }
    .help-card-icon {
      width: 40px; height: 40px;
      border-radius: 10px;
      background: var(--bg-subtle);
      color: var(--accent-text);
      display: flex; align-items: center; justify-content: center;
    }
    .help-card-icon mat-icon { font-size: 20px; height: 20px; width: 20px; }
    .help-card-title {
      font-size: 15px; font-weight: 600; color: var(--text); margin: 0;
    }
    .help-card-body {
      font-size: 13px; color: var(--text-muted); margin: 0;
      line-height: 1.5;
    }
    .help-card-link {
      display: inline-flex; align-items: center; gap: 4px;
      margin-top: auto;
      font-size: 13px; font-weight: 500;
      color: var(--accent-text);
      text-decoration: none;
    }
    .help-card-link mat-icon {
      font-size: 16px; height: 16px; width: 16px;
    }
    .help-card-link:hover span { text-decoration: underline; }

    /* Contact */
    .contact-card {
      display: flex; gap: 16px; align-items: center;
      padding: 18px;
      background: var(--bg-subtle);
    }
    .contact-icon {
      font-size: 28px; height: 28px; width: 28px;
      color: var(--accent-text);
      flex-shrink: 0;
    }
    .contact-title { font-size: 15px; font-weight: 600; color: var(--text); margin: 0; }
    .contact-body { font-size: 13px; color: var(--text-muted); margin: 4px 0 0; }
  `],
})
export class HelpComponent {
  sections: HelpSection[] = [
    {
      icon: 'people_outline', titleKey: 'help.members.title', bodyKey: 'help.members.body',
      link: { path: '/members', labelKey: 'help.go' },
    },
    {
      icon: 'card_membership', titleKey: 'help.plans.title', bodyKey: 'help.plans.body',
      link: { path: '/plans', labelKey: 'help.go' },
    },
    {
      icon: 'receipt_long', titleKey: 'help.invoices.title', bodyKey: 'help.invoices.body',
      link: { path: '/invoices', labelKey: 'help.go' },
    },
    {
      icon: 'event_note', titleKey: 'help.classes.title', bodyKey: 'help.classes.body',
      link: { path: '/schedule', labelKey: 'help.go' },
    },
    {
      icon: 'fingerprint', titleKey: 'help.access.title', bodyKey: 'help.access.body',
      link: { path: '/access', labelKey: 'help.go' },
    },
    {
      icon: 'sports_martial_arts', titleKey: 'help.training.title', bodyKey: 'help.training.body',
      link: { path: '/training/trainers', labelKey: 'help.go' },
    },
    {
      icon: 'tune', titleKey: 'help.settings.title', bodyKey: 'help.settings.body',
      link: { path: '/gym-settings', labelKey: 'help.go' },
    },
    {
      icon: 'sms', titleKey: 'help.notifications.title', bodyKey: 'help.notifications.body',
      link: { path: '/notifications', labelKey: 'help.go' },
    },
  ];
}
