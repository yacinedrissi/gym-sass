import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from './i18n.service';

/**
 * Usage in templates:
 *   {{ 'login.title' | t }}
 *   {{ 'invoice.due_in_days' | t:{days: 3} }}
 *
 * Pipe is impure so it re-runs when the language changes. The cost is tiny
 * because each call is just a Map lookup + a couple of string ops.
 */
@Pipe({
  name: 't',
  standalone: true,
  pure: false,
})
export class TranslatePipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(key: string, params?: Record<string, string | number | null | undefined>): string {
    return this.i18n.t(key, params);
  }
}
