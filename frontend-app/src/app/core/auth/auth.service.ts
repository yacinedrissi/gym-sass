import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '@env/environment';
import { Observable, tap } from 'rxjs';
import { I18nService } from '../i18n/i18n.service';
import { Role, TokenResponse, UserSummary } from '../models/models';
import { ThemeService } from '../theme/theme.service';

const ACCESS_KEY = 'gym.access';
const REFRESH_KEY = 'gym.refresh';
const USER_KEY = 'gym.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private theme = inject(ThemeService);
  private i18n = inject(I18nService);

  private readonly _user = signal<UserSummary | null>(this.loadUser());
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  readonly roles = computed<Role[]>(() => this._user()?.roles ?? []);
  readonly displayName = computed(() => {
    const u = this._user();
    return u ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email : '';
  });

  constructor() {
    // On boot, if we already have a user from localStorage, push their saved
    // theme/lang to the live services so the very first paint matches their
    // last session. (handleAuth will do the same on a fresh login.)

    const u = this._user();
    if (u) this.applyPreferencesFromUser(u);
  }

  login(email: string, password: string): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${environment.apiUrl}/auth/login`, { email, password })
      .pipe(tap(res => this.handleAuth(res)));
  }

  refresh(): Observable<TokenResponse> {
    const refreshToken = this.getRefreshToken();
    return this.http.post<TokenResponse>(`${environment.apiUrl}/auth/refresh`, { refreshToken })
      .pipe(tap(res => this.handleAuth(res)));
  }

  logout(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    this._user.set(null);
    this.router.navigate(['/login']);
  }

  hasRole(role: Role): boolean {
    return this._user()?.roles.includes(role) ?? false;
  }

  hasAnyRole(...roles: Role[]): boolean {
    const my = this._user()?.roles ?? [];
    return roles.some(r => my.includes(r));
  }

  getAccessToken(): string | null { return localStorage.getItem(ACCESS_KEY); }
  getRefreshToken(): string | null { return localStorage.getItem(REFRESH_KEY); }

  private handleAuth(res: TokenResponse): void {
    localStorage.setItem(ACCESS_KEY, res.accessToken);
    localStorage.setItem(REFRESH_KEY, res.refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this._user.set(res.user);
    this.applyPreferencesFromUser(res.user);

  }

  /** Push theme + lang from a UserSummary into the live services. */
  private applyPreferencesFromUser(u: UserSummary): void {
    this.theme.hydrateFromServer({
      theme: u.preferredTheme ?? null,
      accent: u.preferredAccent ?? null,
    });
    this.i18n.hydrateFromServer(u.preferredLang ?? null);
  }

  private loadUser(): UserSummary | null {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) as UserSummary : null;
  }
}
