import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@env/environment';

export type ThemeMode = 'light' | 'dark' | 'midnight';
export type ThemeAccent = 'red' | 'blue' | 'green' | 'sunset' | 'ocean' | 'forest' | 'rose';

export interface ThemePrefs {
  mode: ThemeMode;
  accent: ThemeAccent;
}

const STORAGE_KEY = 'gymsaas-theme';

/**
 * Manages UI theme (mode + accent) with two layers of persistence:
 * 1. localStorage — instant first-paint without waiting for the network.
 * 2. Backend — survives device changes. The auth flow seeds these from
 *    {@code UserSummary.preferredTheme/Accent} on login.
 *
 * <p>Writes go: signal → DOM class → localStorage → debounced PUT to backend.
 * The debounce keeps the user from spamming the API while previewing themes.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private http = inject(HttpClient);

  /** Catalog used to render the picker UI. */
  readonly availableModes: { value: ThemeMode; label: string; icon: string }[] = [
    { value: 'light',    label: 'Light',    icon: 'light_mode' },
    { value: 'dark',     label: 'Dark',     icon: 'dark_mode' },
    { value: 'midnight', label: 'Midnight', icon: 'bedtime' },
  ];

  readonly availableAccents: { value: ThemeAccent; label: string; swatch: string }[] = [
    { value: 'red',    label: 'Red',    swatch: '#dc2626' },
    { value: 'blue',   label: 'Blue',   swatch: '#2563eb' },
    { value: 'green',  label: 'Green',  swatch: '#16a34a' },
    { value: 'sunset', label: 'Sunset', swatch: '#ea580c' },
    { value: 'ocean',  label: 'Ocean',  swatch: '#0891b2' },
    { value: 'forest', label: 'Forest', swatch: '#059669' },
    { value: 'rose',   label: 'Rose',   swatch: '#e11d48' },
  ];

  readonly mode = signal<ThemeMode>(this.loadInitialMode());
  readonly accent = signal<ThemeAccent>(this.loadInitialAccent());

  readonly isDark = computed(() => this.mode() === 'dark' || this.mode() === 'midnight');

  /** When true, signal writes won't trigger a backend save — used while
   *  bootstrapping from a server response so we don't ping back unnecessarily. */
  private suspendSync = false;
  private syncTimer: any;

  constructor() {
    effect(() => {
      const m = this.mode();
      const a = this.accent();
      this.applyToDom(m, a);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: m, accent: a })); } catch {}
      if (!this.suspendSync) this.queueServerSync();
    });
  }

  setMode(m: ThemeMode): void { this.mode.set(m); }
  setAccent(a: ThemeAccent): void { this.accent.set(a); }
  toggleMode(): void {
    this.mode.update(m => m === 'light' ? 'dark' : 'light');
  }

  /**
   * Apply preferences pulled from the server (e.g. from the login response's
   * UserSummary). Suspends server sync so we don't echo the same values back.
   */
  hydrateFromServer(prefs: { theme?: string | null; accent?: string | null }): void {
    if (!prefs.theme && !prefs.accent) return;
    this.suspendSync = true;
    try {
      if (prefs.theme && this.availableModes.some(m => m.value === prefs.theme)) {
        this.mode.set(prefs.theme as ThemeMode);
      }
      if (prefs.accent && this.availableAccents.some(a => a.value === prefs.accent)) {
        this.accent.set(prefs.accent as ThemeAccent);
      }
    } finally {
      // Release after the effect has run synchronously in the next microtask
      queueMicrotask(() => { this.suspendSync = false; });
    }
  }

  private queueServerSync(): void {
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      const hasAuth = !!localStorage.getItem('gym.access');
      if (!hasAuth) return;
      this.http.put(`${environment.apiUrl}/me/preferences`, {
        theme: this.mode(),
        accent: this.accent(),
      }).subscribe({
        // Silent failures — losing one sync isn't worth alerting the user
        error: () => {},
      });
    }, 500);
  }

  private applyToDom(mode: ThemeMode, accent: ThemeAccent): void {
    const html = document.documentElement;
    // Strip every previous mode/accent class so toggling is idempotent
    Array.from(html.classList)
      .filter(c => c.startsWith('theme-') || c.startsWith('accent-'))
      .forEach(c => html.classList.remove(c));

    html.classList.add(`theme-${mode}`, `accent-${accent}`);
    // color-scheme drives the browser's native scrollbar and form-control rendering
    html.style.colorScheme = (mode === 'light') ? 'light' : 'dark';
  }

  private loadInitialMode(): ThemeMode {
    const saved = this.loadSaved();
    if (saved?.mode) return saved.mode;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  private loadInitialAccent(): ThemeAccent {
    return this.loadSaved()?.accent ?? 'red';
  }

  private loadSaved(): ThemePrefs | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as ThemePrefs;
      if (!['light', 'dark', 'midnight'].includes(p.mode)) return null;
      const validAccents = ['red', 'blue', 'green', 'sunset', 'ocean', 'forest', 'rose'];
      if (!validAccents.includes(p.accent)) return null;
      return p;
    } catch {
      return null;
    }
  }
}
