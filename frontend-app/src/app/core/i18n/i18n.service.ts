import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';

export type Lang = 'en' | 'fr' | 'ar';

export interface LangMeta {
  code: Lang;
  label: string;     // shown in language picker, in the language itself
  dir: 'ltr' | 'rtl';
  flag: string;      // emoji for quick visual identification
}

export const LANGS: LangMeta[] = [
  { code: 'en', label: 'English', dir: 'ltr', flag: '🇬🇧' },
  { code: 'fr', label: 'Français', dir: 'ltr', flag: '🇫🇷' },
  { code: 'ar', label: 'العربية', dir: 'rtl', flag: '🇲🇦' },
];

const STORAGE_KEY = 'gymsaas-lang';

type Dict = Record<string, string>;

@Injectable({ providedIn: 'root' })
export class I18nService {
  private http = inject(HttpClient);

  /** Currently active language. */
  readonly lang = signal<Lang>(this.loadInitial());

  /** Dictionary for the current language. Replaced when language changes. */
  private dict = signal<Dict>({});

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
      try { localStorage.setItem(STORAGE_KEY, l); } catch { }
      if (!this.suspendSync) this.queueServerSync(l);
    });

    // Eagerly load the initial language so first paint has translations.
    void this.load(this.lang());
  }

  /** Synchronously translate a key. Falls back to the key if missing. */
  t(key: string, params?: Record<string, string | number>): string {
    const raw = this.dict()[key] ?? key;
    if (!params) return raw;
    return Object.entries(params).reduce(
      (acc, [k, v]) => acc.replace(`{${k}}`, String(v)),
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
        error: () => { },
      });
    }, 500);
  }

  metaFor(l: Lang): LangMeta {
    return LANGS.find(x => x.code === l) ?? LANGS[0];
  }

  private async load(l: Lang): Promise<void> {

    if (this.loaded.has(l)) {
      this.dict.set(this.loaded.get(l)!);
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
      }
    } catch (e) {
      console.warn(`[i18n] Failed to load ${l}.json`, e);
    }
  }

  private loadInitial(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
      if (saved && LANGS.some(l => l.code === saved)) return saved;
    } catch { }
    // Browser preference
    const browser = (navigator.language || 'en').slice(0, 2).toLowerCase();
    if (LANGS.some(l => l.code === browser)) return browser as Lang;
    return 'en';
  }
}
