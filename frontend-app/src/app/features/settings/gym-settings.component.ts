import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { GymSettingsApi, GymSettings } from '@core/services/gym-settings.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PhotoUploadComponent } from '../../shared/photo-upload.component';
import { environment } from '@env/environment';

@Component({
  selector: 'app-gym-settings',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatFormFieldModule, MatInputModule, MatIconModule,
    MatProgressSpinnerModule, MatTabsModule,
    PhotoUploadComponent, TranslatePipe,
  ],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'settings.gym.title' | t }}</h1>
          <p class="page-sub">{{ 'settings.gym.sub' | t }}</p>
        </div>
      </header>

      @if (loading()) {
        <div class="loading"><mat-spinner diameter="32"></mat-spinner></div>
      } @else {
        <mat-tab-group class="settings-tabs">

          <!-- BRANDING TAB -->
          <mat-tab [label]="'settings.gym.branding' | t">
            <div class="tab-body">

              <!-- Logo upload -->
              <div class="card section">
                <div class="section-head">
                  <p class="section-title">{{ 'settings.gym.logo' | t }}</p>
                  <p class="section-sub">{{ 'settings.gym.logo_sub' | t }}</p>
                </div>
                <div class="section-body logo-row">
                  <app-photo-upload
                    [photoUrl]="logoUrl()"
                    uploadUrl="/gym/logo"
                    [initials]="(settings()?.name?.[0] ?? 'G').toUpperCase()"
                    size="large"
                    (changed)="onLogoChanged($event)">
                  </app-photo-upload>
                  <div class="logo-meta">
                    <p class="logo-meta-line"><strong>{{ settings()?.name }}</strong></p>
                    <p class="logo-meta-line">{{ 'settings.gym.logo_tip' | t }}</p>
                  </div>
                </div>
              </div>

              <!-- Contact info -->
              <form [formGroup]="form" class="card section" (ngSubmit)="save()">
                <div class="section-head">
                  <p class="section-title">{{ 'settings.gym.contact' | t }}</p>
                  <p class="section-sub">{{ 'settings.gym.contact_sub' | t }}</p>
                </div>
                <div class="section-body grid-2">
                  <mat-form-field appearance="outline" class="span-2">
                    <mat-label>{{ 'settings.gym.address' | t }}</mat-label>
                    <input matInput formControlName="address">
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'settings.gym.city' | t }}</mat-label>
                    <input matInput formControlName="city">
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'settings.gym.phone' | t }}</mat-label>
                    <input matInput formControlName="phone">
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-2">
                    <mat-label>{{ 'settings.gym.contact_email' | t }}</mat-label>
                    <input matInput type="email" formControlName="contactEmail">
                  </mat-form-field>
                </div>
              </form>

            </div>
          </mat-tab>

          <!-- INVOICE TAB -->
          <mat-tab [label]="'settings.gym.invoice' | t">
            <div class="tab-body">
              <form [formGroup]="form" class="card section" (ngSubmit)="save()">
                <div class="section-head">
                  <p class="section-title">{{ 'settings.gym.invoice_header_title' | t }}</p>
                  <p class="section-sub">{{ 'settings.gym.invoice_header_sub' | t }}</p>
                </div>
                <div class="section-body">
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'settings.gym.tax_id' | t }}</mat-label>
                    <input matInput formControlName="taxId" placeholder="ICE 002 345 678">
                    <mat-hint>{{ 'settings.gym.tax_id_hint' | t }}</mat-hint>
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'settings.gym.invoice_top_text' | t }}</mat-label>
                    <textarea matInput rows="3" formControlName="invoiceHeader"
                              [placeholder]="'settings.gym.invoice_top_placeholder' | t"></textarea>
                    <mat-hint>{{ 'settings.gym.invoice_top_hint' | t }}</mat-hint>
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'settings.gym.invoice_bottom_text' | t }}</mat-label>
                    <textarea matInput rows="3" formControlName="invoiceFooter"
                              [placeholder]="'settings.gym.invoice_bottom_placeholder' | t"></textarea>
                    <mat-hint>{{ 'settings.gym.invoice_bottom_hint' | t }}</mat-hint>
                  </mat-form-field>
                </div>
              </form>

              <div class="card section preview-card">
                <div class="section-head">
                  <p class="section-title">{{ 'settings.gym.preview' | t }}</p>
                  <p class="section-sub">{{ 'settings.gym.preview_sub' | t }}</p>
                </div>
                <div class="section-body">
                  <div class="invoice-preview">
                    @if (logoUrl()) {
                      <img [src]="resolvedLogoUrl()" class="preview-logo" alt="Logo">
                    }
                    <p class="preview-name">{{ settings()?.name }}</p>
                    <p class="preview-meta">{{ settings()?.address }}</p>
                    <p class="preview-meta">{{ settings()?.phone }}</p>
                    @if (form.value.taxId) {
                      <p class="preview-meta">{{ 'settings.gym.tax_id' | t }}: {{ form.value.taxId }}</p>
                    }

                    @if (form.value.invoiceHeader) {
                      <p class="preview-block preview-header">{{ form.value.invoiceHeader }}</p>
                    }

                    <hr class="preview-divider">
                    <p class="preview-placeholder">— {{ 'settings.gym.preview_lines' | t }} —</p>
                    <hr class="preview-divider">

                    @if (form.value.invoiceFooter) {
                      <p class="preview-block preview-footer">{{ form.value.invoiceFooter }}</p>
                    }
                  </div>
                </div>
              </div>
            </div>
          </mat-tab>

        </mat-tab-group>

        <!-- Sticky save bar -->
        @if (form.dirty) {
          <div class="save-bar">
            <p class="save-bar-text">{{ 'settings.gym.unsaved' | t }}</p>
            <div class="save-bar-actions">
              <button class="btn" type="button" (click)="reset()">{{ 'common.cancel' | t }}</button>
              <button class="btn btn-primary" type="button" (click)="save()" [disabled]="saving()">
                @if (saving()) { <mat-spinner diameter="14"></mat-spinner> }
                <span>{{ 'common.save' | t }}</span>
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .page { padding: 24px 32px; max-width: 960px; margin: 0 auto; padding-bottom: 100px; }
    @media (max-width: 640px) { .page { padding: 16px; padding-bottom: 100px; } }

    .page-header { margin-bottom: 24px; }
    .page-title {
      font-size: 26px; font-weight: 700; color: var(--text);
      margin: 0; letter-spacing: -0.02em;
    }
    .page-sub { font-size: 14px; color: var(--text-muted); margin: 4px 0 0; }

    .loading { display: flex; justify-content: center; padding: 60px 0; }

    .settings-tabs { background: transparent; }
    .tab-body { padding: 20px 0; display: flex; flex-direction: column; gap: 16px; }

    .section { padding: 0; overflow: hidden; }
    .section-head {
      padding: 16px 20px;
      border-bottom: 1px solid var(--border);
    }
    .section-title { font-size: 15px; font-weight: 600; color: var(--text); margin: 0; }
    .section-sub { font-size: 13px; color: var(--text-muted); margin: 4px 0 0; }
    .section-body { padding: 20px; display: flex; flex-direction: column; gap: 12px; }

    .logo-row {
      display: flex;
      gap: 24px;
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .logo-meta { flex: 1; min-width: 200px; padding-top: 12px; }
    .logo-meta-line { font-size: 13px; color: var(--text-muted); margin: 0 0 6px; }
    .logo-meta-line strong { color: var(--text); font-weight: 600; }

    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .grid-2 .span-2 { grid-column: span 2; }
    @media (max-width: 600px) {
      .grid-2 { grid-template-columns: 1fr; }
      .grid-2 .span-2 { grid-column: span 1; }
    }

    .preview-card { background: var(--bg-subtle); }
    .invoice-preview {
      background: white;
      color: #1a1a1a;
      padding: 28px;
      border-radius: var(--radius);
      box-shadow: var(--shadow-sm);
      max-width: 540px;
      margin: 0 auto;
      font-family: var(--font-sans);
    }
    .preview-logo { max-height: 50px; width: auto; margin-bottom: 12px; }
    .preview-name { font-size: 22px; font-weight: 700; margin: 0; }
    .preview-meta { font-size: 12px; color: #666; margin: 2px 0; }
    .preview-block {
      font-size: 13px; color: #444; margin: 16px 0; line-height: 1.5;
      white-space: pre-wrap;
    }
    .preview-header { margin-top: 20px; }
    .preview-footer { text-align: center; }
    .preview-divider { border: none; border-top: 1px solid #e5e5e5; margin: 16px 0; }
    .preview-placeholder { font-size: 12px; color: #aaa; text-align: center; font-style: italic; }

    /* Sticky save bar */
    .save-bar {
      position: fixed;
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%);
      width: calc(100% - 32px);
      max-width: 700px;
      background: var(--bg-elevated);
      border: 1px solid var(--border-strong);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      z-index: 10;
    }
    .save-bar-text { font-size: 13px; color: var(--text); margin: 0; flex: 1; }
    .save-bar-actions { display: flex; gap: 8px; }
  `],
})
export class GymSettingsComponent implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(GymSettingsApi);
  private snack = inject(MatSnackBar);

  loading = signal(true);
  saving = signal(false);
  settings = signal<GymSettings | null>(null);
  logoUrl = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    address: [''],
    city: [''],
    phone: [''],
    contactEmail: ['', Validators.email],
    taxId: [''],
    invoiceHeader: [''],
    invoiceFooter: [''],
  });

  /** Builds an absolute URL to the logo image, accounting for the API host. */
  resolvedLogoUrl(): string {
    const url = this.logoUrl();
    if (!url) return '';
    if (url.startsWith('http')) return url;
    const apiOrigin = environment.apiUrl.replace(/\/api\/v\d+\/?$/, '');
    return apiOrigin + url;
  }

  ngOnInit(): void {
    this.api.get().subscribe(s => {
      this.settings.set(s);
      this.logoUrl.set(s.logoUrl ?? null);
      this.form.patchValue({
        address: s.address ?? '',
        city: s.city ?? '',
        phone: s.phone ?? '',
        contactEmail: s.contactEmail ?? '',
        taxId: s.taxId ?? '',
        invoiceHeader: s.invoiceHeader ?? '',
        invoiceFooter: s.invoiceFooter ?? '',
      });
      this.form.markAsPristine();
      this.loading.set(false);
    });
  }

  onLogoChanged(url: string | null): void {
    this.logoUrl.set(url);
    if (this.settings()) {
      this.settings.update(s => s ? { ...s, logoUrl: url ?? undefined } : s);
    }
    this.snack.open('Logo updated.', 'OK', { duration: 2000 });
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.api.update(this.form.value).subscribe({
      next: s => {
        this.settings.set(s);
        this.form.markAsPristine();
        this.saving.set(false);
        this.snack.open('Settings saved.', 'OK', { duration: 2000 });
      },
      error: () => this.saving.set(false),
    });
  }

  reset(): void {
    const s = this.settings();
    if (!s) return;
    this.form.patchValue({
      address: s.address ?? '',
      city: s.city ?? '',
      phone: s.phone ?? '',
      contactEmail: s.contactEmail ?? '',
      taxId: s.taxId ?? '',
      invoiceHeader: s.invoiceHeader ?? '',
      invoiceFooter: s.invoiceFooter ?? '',
    });
    this.form.markAsPristine();
  }
}
