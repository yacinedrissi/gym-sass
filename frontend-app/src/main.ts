import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideZoneChangeDetection, provideAppInitializer, inject } from '@angular/core';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { authInterceptor } from './app/core/interceptors/auth.interceptor';
import { errorInterceptor } from './app/core/interceptors/error.interceptor';
import { I18nService } from './app/core/i18n/i18n.service';

bootstrapApplication(AppComponent, {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideAnimationsAsync(),
    // Block bootstrap on the i18n dictionary so the first paint never shows
    // raw translation keys like "login.title". The promise resolves either
    // when the JSON loads OR when it errors — we always have the embedded
    // English fallback to fall back on.
    provideAppInitializer(() => inject(I18nService).ready()),
  ],
}).catch(err => console.error(err));
