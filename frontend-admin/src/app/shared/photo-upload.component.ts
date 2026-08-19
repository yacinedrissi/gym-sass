import { Component, EventEmitter, HostListener, Input, Output, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { environment } from '@env/environment';
import { ConfirmService } from './dialogs/confirm.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';

/**
 * Drop-in photo uploader. Use it like:
 *
 *   <app-photo-upload
 *     [photoUrl]="member.photoUrl"
 *     [uploadUrl]="'/members/' + member.id + '/photo'"
 *     [initials]="initials"
 *     (changed)="onPhotoChange($event)">
 *   </app-photo-upload>
 *
 * The component renders the photo if one exists (with a delete affordance on
 * hover) or a click-and-drop circle with the user's initials otherwise.
 * It POSTs the file as multipart/form-data and emits the new {@code photoUrl}
 * (or {@code null} on delete) so the parent can update its model.
 *
 * The upload URL is whatever the backend exposes — both
 * {@code /api/v1/users/{id}/photo} and {@code /api/v1/members/{id}/photo}
 * follow the same contract: POST returns {photoUrl}, DELETE returns 204.
 */
@Component({
  selector: 'app-photo-upload',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="photo-wrap"
         [class.photo-dragover]="dragOver()"
         (dragover)="onDragOver($event)"
         (dragleave)="onDragLeave()"
         (drop)="onDrop($event)">

      @if (uploading()) {
        <div class="photo-circle photo-loading">
          <mat-spinner diameter="32"></mat-spinner>
        </div>
      } @else if (photoUrl) {
        <div class="photo-circle photo-has-image"
             [style.background-image]="'url(' + resolvedUrl() + ')'">
          <button type="button" class="photo-overlay" (click)="trigger()" aria-label="Change photo">
            <mat-icon>edit</mat-icon>
          </button>
          <button type="button" class="photo-delete" (click)="remove()" aria-label="Remove photo">
            <mat-icon>close</mat-icon>
          </button>
        </div>
      } @else {
        <button type="button" class="photo-circle photo-empty" (click)="trigger()">
          <span class="photo-initials">{{ initials || '?' }}</span>
          <span class="photo-empty-cta">
            <mat-icon>photo_camera</mat-icon>
            <span>{{ 'photo.add' | t }}</span>
          </span>
        </button>
      }

      <!-- Hidden file input -->
      <input #fileInput
             type="file"
             accept="image/jpeg,image/png,image/webp"
             (change)="onFileChosen($event)"
             hidden>

      @if (size === 'large') {
        <p class="photo-hint">JPG, PNG, or WebP · max 5 MB</p>
      }
    </div>
  `,
  styles: [`
    .photo-wrap {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .photo-circle {
      position: relative;
      width: 120px; height: 120px;
      border-radius: 50%;
      background-position: center;
      background-size: cover;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }
    :host([size="small"]) .photo-circle { width: 64px; height: 64px; }
    :host([size="medium"]) .photo-circle { width: 88px; height: 88px; }
    :host([size="large"]) .photo-circle { width: 140px; height: 140px; }

    /* Empty state — clickable button */
    .photo-empty {
      background: var(--bg-subtle);
      border: 2px dashed var(--border-strong);
      color: var(--text-muted);
      cursor: pointer;
      flex-direction: column;
      gap: 4px;
      font-family: inherit;
      padding: 0;
    }
    .photo-empty:hover {
      background: var(--bg-hover);
      border-color: var(--accent);
      color: var(--accent-text);
    }
    .photo-initials {
      font-size: 28px;
      font-weight: 700;
      color: var(--text);
      letter-spacing: -0.02em;
    }
    .photo-empty-cta {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      font-size: 11px;
      font-weight: 500;
      opacity: 0;
      transform: translateY(4px);
      transition: all 0.2s;
      position: absolute;
      inset: 0;
      justify-content: center;
      background: rgba(0, 0, 0, 0.55);
      color: white;
      border-radius: 50%;
    }
    .photo-empty-cta mat-icon { font-size: 22px; height: 22px; width: 22px; }
    .photo-empty:hover .photo-empty-cta {
      opacity: 1;
      transform: translateY(0);
    }
    .photo-empty:hover .photo-initials { opacity: 0; }

    /* Filled state */
    .photo-has-image {
      box-shadow: 0 0 0 2px var(--bg-elevated), 0 0 0 3px var(--border);
    }
    .photo-overlay {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      background: rgba(0,0,0,0.45);
      color: white;
      border: none;
      cursor: pointer;
      opacity: 0;
      transition: opacity 0.15s;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .photo-overlay mat-icon { font-size: 28px; height: 28px; width: 28px; }
    .photo-has-image:hover .photo-overlay { opacity: 1; }
    .photo-delete {
      position: absolute;
      top: 0;
      inset-inline-end: 0;
      width: 28px; height: 28px;
      border-radius: 50%;
      background: var(--danger);
      color: white;
      border: 2px solid var(--bg-elevated);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.15s;
    }
    .photo-delete mat-icon { font-size: 14px; height: 14px; width: 14px; }
    .photo-has-image:hover .photo-delete { opacity: 1; }

    /* Drag-over */
    .photo-dragover .photo-empty,
    .photo-dragover .photo-has-image {
      border-color: var(--accent);
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 25%, transparent);
    }

    .photo-loading {
      background: var(--bg-subtle);
      border: 1px solid var(--border);
    }

    .photo-hint {
      font-size: 11px;
      color: var(--text-faint);
      margin: 0;
    }
  `],
})
export class PhotoUploadComponent {
  private http = inject(HttpClient);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmService);

  /** Current photo URL — relative like "/uploads/photo/<uuid>.jpg" or absolute. */
  @Input() photoUrl: string | null = null;

  /** API path under /api/v1 — e.g. "/users/123/photo" or "/members/abc/photo". */
  @Input() uploadUrl = '';

  /** Initials shown when no photo is set. */
  @Input() initials = '';

  /** Controls circle size: small (64px), medium (88px), large (140px). */
  @Input() size: 'small' | 'medium' | 'large' = 'large';

  @Output() changed = new EventEmitter<string | null>();

  uploading = signal(false);
  dragOver = signal(false);

  /** Builds an absolute URL to fetch the image. The backend serves from
   *  /uploads/... at the API origin, not the Angular dev server, so we have
   *  to prepend the API host. We strip /api/v1 from environment.apiUrl since
   *  the file path is at the root. */
  resolvedUrl = computed(() => {
    if (!this.photoUrl) return '';
    if (this.photoUrl.startsWith('http')) return this.photoUrl;
    const apiOrigin = environment.apiUrl.replace(/\/api\/v\d+\/?$/, '');
    return apiOrigin + this.photoUrl;
  });

  trigger(): void {
    const input = document.querySelector<HTMLInputElement>('app-photo-upload input[type=file]');
    input?.click();
  }

  onFileChosen(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    if (input.files && input.files[0]) this.upload(input.files[0]);
    input.value = ''; // reset so re-uploading the same file fires change
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(true);
  }
  onDragLeave(): void { this.dragOver.set(false); }
  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(false);
    const file = e.dataTransfer?.files[0];
    if (file) this.upload(file);
  }

  async upload(file: File): Promise<void> {
    if (!this.uploadUrl) {
      console.warn('[photo-upload] uploadUrl not provided');
      return;
    }
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      this.snack.open('Only JPEG, PNG, or WebP images are allowed.', 'OK', { duration: 3000 });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.snack.open('File too large — max 5 MB.', 'OK', { duration: 3000 });
      return;
    }
    this.uploading.set(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await firstValueFrom(
        this.http.post<{ photoUrl: string }>(`${environment.apiUrl}${this.uploadUrl}`, fd)
      );
      this.photoUrl = res.photoUrl;
      this.changed.emit(res.photoUrl);
    } catch {
      this.snack.open('Upload failed. Please try again.', 'OK', { duration: 3000 });
    } finally {
      this.uploading.set(false);
    }
  }

  async remove(): Promise<void> {
    if (!this.uploadUrl) return;
    const ok = await this.confirm.danger({
      title: 'Remove this photo?',
      message: 'You can upload a new one anytime.',
      confirmLabel: 'Remove',
    });
    if (!ok) return;
    this.uploading.set(true);
    try {
      await firstValueFrom(this.http.delete(`${environment.apiUrl}${this.uploadUrl}`));
      this.photoUrl = null;
      this.changed.emit(null);
    } catch {
      this.snack.open('Could not remove the photo.', 'OK', { duration: 3000 });
    } finally {
      this.uploading.set(false);
    }
  }
}
