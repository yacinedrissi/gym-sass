import { Injectable, signal, computed, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '@env/environment';

export type Lang = 'en' | 'fr' | 'ar';

export interface LangMeta {
  code: Lang;
  label: string;     // shown in language picker, in the language itself
  dir: 'ltr' | 'rtl';
  flag: string;      // emoji for quick visual identification
}

export const LANGS: LangMeta[] = [
  { code: 'en', label: 'English',  dir: 'ltr', flag: '🇬🇧' },
  { code: 'fr', label: 'Français', dir: 'ltr', flag: '🇫🇷' },
  { code: 'ar', label: 'العربية',  dir: 'rtl', flag: '🇲🇦' },
];

const STORAGE_KEY = 'gymsaas-lang';

type Dict = Record<string, string>;

/**
 * Minimum-viable English dictionary used as a synchronous fallback. Components
 * can render with these keys *before* the proper bundle arrives, so on a fresh
 * page load the user never sees raw keys like {@code login.title}.
 *
 * <p>This is built into the JS bundle (zero network latency) and gets
 * replaced by the proper localized JSON once it loads — usually within a
 * few hundred ms. Keep this in sync with {@code en.json} for the most-used
 * keys; missing keys gracefully fall back to the key itself.
 *
 * <p>If a user's preferred language is not English, we'll still flash English
 * for a few hundred ms before the proper bundle arrives. That's acceptable —
 * the alternative (raw keys like "login.title") was worse.
 */
const FALLBACK_EN: Dict = {
  'app.name': 'GymSaaS',
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.confirm': 'Confirm',
  'common.loading': 'Loading…',
  'common.search': 'Search',
  'common.close': 'Close',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.ok': 'OK',
  'login.title': 'Sign in',
  'login.email': 'Email',
  'login.password': 'Password',
  'login.submit': 'Sign in',
  'nav.dashboard': 'Dashboard',
  'nav.members': 'Members',
  'nav.plans': 'Plans',
  'nav.invoices': 'Invoices',
  'nav.classes': 'Classes',
  'nav.schedule': 'Schedule',
  'nav.access': 'Access',
  'nav.kiosk': 'Kiosk',
  'nav.notifications': 'Notifications',
  'nav.users': 'Users',
  'nav.gym_settings': 'Settings',
  'nav.help': 'Help',
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  private http = inject(HttpClient);

  /** Currently active language. */
  readonly lang = signal<Lang>(this.loadInitial());

  /**
   * Dictionary for the current language. Starts populated with the English
   * fallback so the first paint never shows raw translation keys, then gets
   * replaced as soon as the proper localized JSON loads.
   */
  private dict = signal<Dict>({ ...FALLBACK_EN });

  /**
   * Bumps every time we swap the dictionary. The {@code TranslatePipe} reads
   * this signal so Angular re-runs the pipe whenever a new language loads.
   * Without this, components rendered before the JSON resolves would keep
   * showing the fallback English forever (impure pipes only re-run on CD,
   * and a service-side state change doesn't trigger CD by itself).
   */
  readonly version = signal(0);

  /** Computed convenience flags. */
  readonly isRtl = computed(() => this.metaFor(this.lang()).dir === 'rtl');

  /** Set of dictionaries already loaded so we don't refetch. */
  private loaded = new Map<Lang, Dict>();

  /** Mirrors {@code ThemeService.suspendSync} — set during a server-driven
   *  hydration so we don't echo the value back. */
  private suspendSync = false;
  private syncTimer: any;

  constructor() {
    // Apply lang + dir to <html> reactively, persist choice + push to backend.
    effect(() => {
      const l = this.lang();
      const meta = this.metaFor(l);
      const html = document.documentElement;
      html.lang = l;
      html.dir = meta.dir;
      try { localStorage.setItem(STORAGE_KEY, l); } catch {}
      if (!this.suspendSync) this.queueServerSync(l);
    });

    // Eagerly load the initial language so first paint has translations.
    void this.load(this.lang());
  }

  /**
   * Returns a Promise that resolves when the initial dictionary is loaded.
   * Used by {@code APP_INITIALIZER} so the first paint never shows raw keys.
   * Resolves regardless of whether the load succeeded — we always have the
   * English fallback to fall back on.
   */
  ready(): Promise<void> {
    return this.load(this.lang()).catch(() => {});
  }

  /**
   * Synchronously translate a key. Falls back to the key if missing.
   *
   * <p>Param values can be {@code undefined} or {@code null} — they're
   * stringified to empty so templates don't need to coalesce on every
   * possibly-undefined signal access. (e.g.
   * {@code 'kiosk.hello' | t:{name: result()?.name}} just works.)
   */
  t(key: string, params?: Record<string, string | number | null | undefined>): string {
    // Subscribe to the version signal so impure-pipe consumers re-render
    // when the dict swaps.
    this.version();
    const raw = this.dict()[key] ?? FALLBACK_EN[key] ?? key;
    if (!params) return raw;
    return Object.entries(params).reduce(
      (acc, [k, v]) => acc.replace(`{${k}}`, v == null ? '' : String(v)),
      raw,
    );
  }

  /** Switch language. Loads the dictionary if not already cached. */
  async setLang(l: Lang): Promise<void> {
    await this.load(l);
    this.lang.set(l);
  }

  /** Apply a language pulled from the server (login response).
   *  Suspends server sync so we don't ping back. */
  hydrateFromServer(lang: string | null | undefined): void {
    if (!lang || !LANGS.some(l => l.code === lang)) return;
    this.suspendSync = true;
    try {
      void this.setLang(lang as Lang);
    } finally {
      queueMicrotask(() => { this.suspendSync = false; });
    }
  }

  private queueServerSync(l: Lang): void {
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      const hasAuth = !!localStorage.getItem('gym.access');
      if (!hasAuth) return;
      this.http.put(`${environment.apiUrl}/me/preferences`, { lang: l }).subscribe({
        // Best-effort sync; auth interceptor will retry, the bell shouldn't toast on failure
        error: () => {},
      });
    }, 500);
  }

  metaFor(l: Lang): LangMeta {
    return LANGS.find(x => x.code === l) ?? LANGS[0];
  }

  private async load(l: Lang): Promise<void> {
    if (this.loaded.has(l)) {
      this.dict.set(this.loaded.get(l)!);
      this.version.update(v => v + 1);
      return;
    }
    try {
      const dict = await firstValueFrom(
        this.http.get<Dict>(`/assets/i18n/${l}.json`)
      );
      this.loaded.set(l, dict);
      // Only swap the active dict if this is still the active language —
      // user might have clicked again before fetch resolved.
      if (this.lang() === l) {
        this.dict.set(dict);
        this.version.update(v => v + 1);
      }
    } catch (e) {
      console.warn(`[i18n] Failed to load ${l}.json`, e);
    }
  }

  /**
   * Resolve initial language with this priority:
   *   1. Saved choice in {@code localStorage}
   *   2. User's browser preference if it matches one of our LANGS
   *      (e.g. {@code navigator.language === 'fr-FR'} → 'fr')
   *   3. English fallback
   *
   * <p>Browser language can be a region code like {@code en-US}, {@code fr-CA},
   * or {@code ar-MA} — we slice the first 2 chars and lower-case to match
   * our short codes.
   */
  private loadInitial(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
      if (saved && LANGS.some(l => l.code === saved)) return saved;
    } catch {}
    try {
      // navigator.languages is the full ordered preference list — try each
      const list = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
      for (const raw of list) {
        const code = (raw || '').slice(0, 2).toLowerCase();
        if (LANGS.some(l => l.code === code)) return code as Lang;
      }
    } catch {}
    return 'en';
  }
}
