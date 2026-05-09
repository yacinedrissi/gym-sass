import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { ThemeService, ThemeAccent, ThemeMode } from '@core/theme/theme.service';
import { I18nService, LANGS, Lang } from '@core/i18n/i18n.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'app-settings-menu',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatMenuModule, TranslatePipe],
  template: `
    <button
      [matMenuTriggerFor]="menu"
      class="btn btn-ghost btn-icon"
      [attr.aria-label]="'settings.title' | t"
      title="{{ 'settings.title' | t }}">
      <mat-icon>tune</mat-icon>
    </button>

    <mat-menu #menu="matMenu" class="settings-menu" xPosition="before" [overlapTrigger]="false">
      <div class="settings-panel" (click)="$event.stopPropagation()">

        <!-- Appearance ------------------------------------------------- -->
        <section>
          <p class="settings-section-title">{{ 'settings.appearance' | t }}</p>

          <!-- Mode toggle (Light / Dark / Midnight) — pulled from service catalog -->
          <div class="toggle-group" role="group">
            @for (m of theme.availableModes; track m.value) {
              <button
                class="toggle-btn"
                [class.toggle-btn-active]="theme.mode() === m.value"
                (click)="setMode(m.value)">
                <mat-icon>{{ m.icon }}</mat-icon>
                <span>{{ ('settings.theme.' + m.value) | t }}</span>
              </button>
            }
          </div>
        </section>

        <!-- Accent colors ---------------------------------------------- -->
        <section>
          <p class="settings-section-title">{{ 'settings.accent' | t }}</p>
          <div class="accent-grid">
            @for (a of theme.availableAccents; track a.value) {
              <button
                class="accent-chip"
                [class.accent-chip-active]="theme.accent() === a.value"
                [attr.aria-label]="a.label"
                [title]="a.label"
                (click)="setAccent(a.value)">
                <span class="accent-swatch" [style.background]="a.swatch"></span>
              </button>
            }
          </div>
        </section>

        <!-- Language --------------------------------------------------- -->
        <section>
          <p class="settings-section-title">{{ 'settings.language' | t }}</p>
          <div class="lang-list">
            @for (l of langs; track l.code) {
              <button
                class="lang-row"
                [class.lang-row-active]="i18n.lang() === l.code"
                (click)="setLang(l.code)">
                <span class="lang-flag">{{ l.flag }}</span>
                <span class="lang-label">{{ l.label }}</span>
                @if (i18n.lang() === l.code) {
                  <mat-icon class="lang-check">check</mat-icon>
                }
              </button>
            }
          </div>
        </section>

      </div>
    </mat-menu>
  `,
  styles: [`
    .settings-panel {
      width: 280px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 18px;
      font-family: var(--font-sans);
    }
    html[dir="rtl"] .settings-panel { font-family: var(--font-arabic); }

    .settings-section-title {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
      margin: 0 0 10px;
    }

    /* Mode segmented toggle (Light / Dark / Midnight) */
    .toggle-group {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 4px;
      padding: 4px;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius);
    }
    .toggle-btn {
      display: flex; align-items: center; justify-content: center; gap: 4px;
      padding: 8px 4px;
      border-radius: 6px;
      background: transparent;
      border: none;
      color: var(--text-muted);
      font-size: 12px; font-weight: 500;
      cursor: pointer;
      transition: all 0.15s;
      font-family: inherit;
    }
    .toggle-btn mat-icon { font-size: 16px; height: 16px; width: 16px; }
    .toggle-btn:hover { color: var(--text); }
    .toggle-btn-active {
      background: var(--bg-elevated);
      color: var(--text);
      box-shadow: var(--shadow-xs);
    }

    /* Accent grid — circular swatches only (label is in the title attr) */
    .accent-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
    }
    .accent-chip {
      aspect-ratio: 1;
      display: flex; align-items: center; justify-content: center;
      padding: 0;
      border-radius: 50%;
      background: transparent;
      border: 2px solid var(--border);
      cursor: pointer;
      transition: all 0.15s;
    }
    .accent-chip:hover { border-color: var(--border-strong); transform: scale(1.06); }
    .accent-chip-active {
      border-color: var(--accent);
      transform: scale(1.08);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent);
    }
    .accent-swatch {
      width: 22px; height: 22px;
      border-radius: 50%;
    }

    /* Language list */
    .lang-list { display: flex; flex-direction: column; gap: 2px; }
    .lang-row {
      display: flex; align-items: center; gap: 10px;
      padding: 8px 10px;
      border-radius: var(--radius);
      background: transparent;
      border: none;
      cursor: pointer;
      color: var(--text);
      font-size: 14px;
      transition: background 0.15s;
    }
    .lang-row:hover { background: var(--bg-hover); }
    .lang-row-active { background: var(--accent-soft); color: var(--accent-text); font-weight: 500; }
    .lang-flag { font-size: 18px; }
    .lang-label { flex: 1; text-align: start; }
    .lang-check { font-size: 18px; height: 18px; width: 18px; color: var(--accent); }
  `],
})
export class SettingsMenuComponent {
  theme = inject(ThemeService);
  i18n = inject(I18nService);

  langs = LANGS;

  setMode(m: ThemeMode): void { this.theme.setMode(m); }
  setAccent(a: ThemeAccent): void { this.theme.setAccent(a); }
  setLang(l: Lang): void { void this.i18n.setLang(l); }
}
