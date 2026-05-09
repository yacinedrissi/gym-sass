import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AccessApi, AccessDevice, AccessLog, AccessCheckResponse } from '@core/services/access.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ConfirmService } from '../../shared/dialogs/confirm.service';

@Component({
  selector: 'app-access',
  standalone: true,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule,
    MatIconModule, MatProgressSpinnerModule, MatTabsModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatMenuModule,
    TranslatePipe,
  ],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'access.title' | t }}</h1>
          <p class="page-sub">{{ 'access.sub' | t }}</p>
        </div>
      </header>

      <mat-tab-group class="page-tabs">

        <!-- DEVICES TAB -->
        <mat-tab [label]="'access.devices' | t">
          <div class="tab-body">

            <!-- Add new -->
            <div class="card section">
              <div class="section-head">
                <div>
                  <p class="section-title">{{ 'access.devices' | t }}</p>
                  <p class="section-sub">{{ 'access.devices_sub' | t }}</p>
                </div>
                <button class="btn btn-primary" (click)="toggleNew()">
                  <mat-icon>add</mat-icon>
                  <span>{{ 'access.add_device' | t }}</span>
                </button>
              </div>

              @if (showNew()) {
                <form [formGroup]="newForm" (ngSubmit)="createDevice()" class="dlg-grid section-body">
                  <mat-form-field appearance="outline" class="span-2">
                    <mat-label>{{ 'access.device_name' | t }}</mat-label>
                    <input matInput formControlName="name" required placeholder="Front entrance">
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'access.location' | t }}</mat-label>
                    <input matInput formControlName="location" placeholder="Lobby">
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'access.ip_address' | t }}</mat-label>
                    <input matInput formControlName="ipAddress" placeholder="192.168.1.10">
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-2">
                    <mat-label>{{ 'access.vendor' | t }}</mat-label>
                    <mat-select formControlName="vendor">
                      <mat-option value="GENERIC">Generic / HTTP webhook</mat-option>
                      <mat-option value="ZKTECO">ZKTeco</mat-option>
                      <mat-option value="SUPREMA">Suprema</mat-option>
                      <mat-option value="HIKVISION">Hikvision</mat-option>
                      <mat-option value="DAHUA">Dahua</mat-option>
                      <mat-option value="SIMULATOR">Simulator (testing)</mat-option>
                    </mat-select>
                  </mat-form-field>
                  <div class="form-actions span-2">
                    <button type="button" class="btn" (click)="toggleNew()">{{ 'common.cancel' | t }}</button>
                    <button type="submit" class="btn btn-primary" [disabled]="newForm.invalid">{{ 'common.create' | t }}</button>
                  </div>
                </form>
              }
            </div>

            <!-- Device list -->
            @if (devices().length === 0 && !loading()) {
              <div class="card empty">
                <mat-icon>fingerprint</mat-icon>
                <p>{{ 'access.no_devices' | t }}</p>
              </div>
            } @else {
              <div class="device-list">
                @for (d of devices(); track d.id) {
                  <div class="card device-card">
                    <div class="device-head">
                      <div class="device-icon">
                        <mat-icon>{{ d.active ? 'sensors' : 'sensors_off' }}</mat-icon>
                      </div>
                      <div class="device-info">
                        <p class="device-name">
                          {{ d.name }}
                          <span class="device-vendor">{{ d.vendor }}</span>
                        </p>
                        <p class="device-meta">
                          @if (d.location) { {{ d.location }} · }
                          @if (d.ipAddress) { {{ d.ipAddress }} }
                          @if (!d.location && !d.ipAddress) { No location set }
                        </p>
                        <p class="device-last">
                          @if (d.lastSeenAt) {
                            Last seen {{ formatTime(d.lastSeenAt) }}
                          } @else {
                            Never connected
                          }
                        </p>
                      </div>
                      <button class="btn btn-ghost btn-icon" [matMenuTriggerFor]="menu">
                        <mat-icon>more_horiz</mat-icon>
                      </button>
                      <mat-menu #menu="matMenu">
                        <button mat-menu-item (click)="toggleActive(d)">
                          <mat-icon>{{ d.active ? 'pause' : 'play_arrow' }}</mat-icon>
                          <span>{{ d.active ? 'Disable' : 'Enable' }}</span>
                        </button>
                        <button mat-menu-item (click)="rotate(d)">
                          <mat-icon>refresh</mat-icon>
                          <span>{{ 'access.rotate_token' | t }}</span>
                        </button>
                        <button mat-menu-item (click)="useInSimulator(d)">
                          <mat-icon>play_circle</mat-icon>
                          <span>{{ 'access.use_in_simulator' | t }}</span>
                        </button>
                        <button mat-menu-item (click)="deleteDevice(d)">
                          <mat-icon>delete_outline</mat-icon>
                          <span>{{ 'common.delete' | t }}</span>
                        </button>
                      </mat-menu>
                    </div>

                    <div class="device-token">
                      <span class="device-token-label">{{ 'access.token' | t }}</span>
                      <code class="device-token-value">{{ d.secretToken }}</code>
                      <button class="btn btn-ghost btn-icon"
                              (click)="copyToken(d.secretToken)"
                              [title]="'access.copy' | t">
                        <mat-icon>content_copy</mat-icon>
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        </mat-tab>

        <!-- SIMULATOR TAB -->
        <mat-tab [label]="'access.simulator' | t">
          <div class="tab-body">
            <div class="card section">
              <div class="section-head">
                <div>
                  <p class="section-title">{{ 'access.simulator' | t }}</p>
                  <p class="section-sub">{{ 'access.simulator_sub' | t }}</p>
                </div>
              </div>
              <div class="section-body sim">
                <mat-form-field appearance="outline">
                  <mat-label>{{ 'access.device' | t }}</mat-label>
                  <mat-select [(ngModel)]="simDeviceId">
                    @for (d of devices(); track d.id) {
                      <mat-option [value]="d.id">{{ d.name }} · {{ d.vendor }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>{{ 'access.member_code' | t }}</mat-label>
                  <input matInput [(ngModel)]="simCode" placeholder="GM-2025-100001">
                </mat-form-field>

                <button class="btn btn-primary sim-go" (click)="simulate()" [disabled]="!simDeviceId || !simCode">
                  <mat-icon>fingerprint</mat-icon>
                  <span>{{ 'access.simulate_scan' | t }}</span>
                </button>

                @if (simResult(); as r) {
                  <div class="sim-result"
                       [class.sim-allow]="r.allowed"
                       [class.sim-deny]="!r.allowed">
                    <mat-icon>{{ r.allowed ? 'check_circle' : 'cancel' }}</mat-icon>
                    <div>
                      <p class="sim-result-title">
                        {{ r.allowed ? ('access.allowed' | t) : ('access.denied' | t) }}
                      </p>
                      <p class="sim-result-msg">{{ r.message }}</p>
                      @if (r.memberName) { <p class="sim-result-meta">{{ r.memberName }}</p> }
                      @if (r.validUntil) {
                        <p class="sim-result-meta">{{ 'access.valid_until' | t }}: {{ r.validUntil }}</p>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>

            <div class="card section">
              <div class="section-head">
                <p class="section-title">{{ 'access.integration_guide' | t }}</p>
              </div>
              <div class="section-body integration">
                <p>{{ 'access.integration_intro' | t }}</p>
                <pre class="integration-code">POST {{ apiBase }}/access/check
X-Access-Token: &lt;your-device-token&gt;
Content-Type: application/json

&#123; "memberCode": "GM-2025-100001" &#125;</pre>
                <p>{{ 'access.integration_response' | t }}</p>
                <pre class="integration-code">&#123;
  "allowed": true,
  "reason": "ALLOWED",
  "message": "Welcome, Sara!",
  "memberName": "Sara Bennani",
  "validUntil": "2026-08-15"
&#125;</pre>
              </div>
            </div>
          </div>
        </mat-tab>

        <!-- LOGS TAB -->
        <mat-tab [label]="'access.logs' | t">
          <div class="tab-body">
            @if (logs().length === 0) {
              <div class="card empty">
                <mat-icon>list_alt</mat-icon>
                <p>{{ 'access.no_logs' | t }}</p>
              </div>
            } @else {
              <div class="card">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>{{ 'common.date' | t }}</th>
                      <th>{{ 'access.member_code' | t }}</th>
                      <th>{{ 'common.status' | t }}</th>
                      <th>{{ 'access.reason' | t }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (l of logs(); track l.id) {
                      <tr>
                        <td class="num">{{ formatDateTime(l.createdAt) }}</td>
                        <td><code>{{ l.presentedId || '—' }}</code></td>
                        <td>
                          <span class="pill" [ngClass]="l.allowed ? 'pill-active' : 'pill-suspended'">
                            {{ l.allowed ? 'ALLOWED' : 'DENIED' }}
                          </span>
                        </td>
                        <td class="muted">{{ l.reason.replace('_', ' ').toLowerCase() }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        </mat-tab>

      </mat-tab-group>
    </div>
  `,
  styles: [`
    .page { padding: 24px 32px; max-width: 1100px; margin: 0 auto; }
    @media (max-width: 640px) { .page { padding: 16px; } }

    .page-header { margin-bottom: 16px; }
    .page-title { font-size: 26px; font-weight: 700; color: var(--text); margin: 0; letter-spacing: -0.02em; }
    .page-sub { font-size: 14px; color: var(--text-muted); margin: 4px 0 0; }

    .tab-body { padding: 20px 0; display: flex; flex-direction: column; gap: 16px; }

    .section { padding: 0; overflow: hidden; }
    .section-head {
      padding: 16px 20px;
      border-bottom: 1px solid var(--border);
      display: flex; justify-content: space-between; align-items: center;
      gap: 12px;
    }
    .section-title { font-size: 15px; font-weight: 600; color: var(--text); margin: 0; }
    .section-sub { font-size: 13px; color: var(--text-muted); margin: 4px 0 0; }
    .section-body { padding: 20px; }

    .span-2 { grid-column: span 2; }
    @media (max-width: 600px) {
      .dlg-grid .span-2 { grid-column: span 1; }
    }
    .form-actions { display: flex; gap: 8px; justify-content: flex-end; }

    .empty {
      text-align: center; padding: 48px; color: var(--text-muted);
    }
    .empty mat-icon { font-size: 36px; height: 36px; width: 36px; opacity: 0.4; }
    .empty p { margin: 12px 0 0; }

    .device-list { display: flex; flex-direction: column; gap: 12px; }
    .device-card { padding: 16px; }
    .device-head {
      display: flex; gap: 14px; align-items: center;
    }
    .device-icon {
      width: 40px; height: 40px;
      border-radius: 10px;
      background: var(--accent-soft); color: var(--accent-text);
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .device-info { flex: 1; min-width: 0; }
    .device-name {
      font-size: 14px; font-weight: 600; color: var(--text); margin: 0;
      display: flex; align-items: center; gap: 8px;
    }
    .device-vendor {
      font-size: 10px; padding: 2px 8px;
      background: var(--bg-subtle); color: var(--text-muted);
      border-radius: 999px;
      letter-spacing: 0.04em;
    }
    .device-meta { font-size: 13px; color: var(--text-muted); margin: 2px 0 0; }
    .device-last { font-size: 11px; color: var(--text-faint); margin: 4px 0 0; }

    .device-token {
      margin-top: 12px;
      display: flex; align-items: center; gap: 8px;
      padding: 8px 12px;
      background: var(--bg-subtle);
      border-radius: var(--radius);
      font-size: 12px;
    }
    .device-token-label { color: var(--text-muted); }
    .device-token-value {
      flex: 1;
      font-family: var(--font-mono);
      color: var(--text);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Simulator */
    .sim {
      display: flex; flex-direction: column; gap: 14px;
    }
    .sim-go { align-self: flex-start; }
    .sim-result {
      display: flex; gap: 14px; align-items: flex-start;
      padding: 14px;
      border-radius: var(--radius);
      border: 1px solid;
    }
    .sim-allow {
      background: color-mix(in srgb, var(--success) 8%, transparent);
      border-color: color-mix(in srgb, var(--success) 30%, transparent);
    }
    .sim-deny {
      background: color-mix(in srgb, var(--danger) 8%, transparent);
      border-color: color-mix(in srgb, var(--danger) 30%, transparent);
    }
    .sim-allow mat-icon { color: var(--success); font-size: 28px; height: 28px; width: 28px; }
    .sim-deny mat-icon { color: var(--danger); font-size: 28px; height: 28px; width: 28px; }
    .sim-result-title { font-size: 14px; font-weight: 600; margin: 0; color: var(--text); }
    .sim-result-msg { font-size: 13px; color: var(--text-muted); margin: 4px 0 0; }
    .sim-result-meta { font-size: 12px; color: var(--text-muted); margin: 2px 0 0; }

    /* Integration guide */
    .integration p { font-size: 13px; color: var(--text-muted); margin: 0 0 10px; }
    .integration-code {
      background: var(--bg-subtle);
      color: var(--text);
      padding: 12px;
      border-radius: var(--radius);
      font-size: 12px;
      font-family: var(--font-mono);
      margin: 0 0 16px;
      overflow-x: auto;
    }

    .data-table { width: 100%; }
    .num { font-variant-numeric: tabular-nums; font-size: 13px; }
    .muted { color: var(--text-muted); }
    code {
      font-family: async var(--font-mono);
      font-size: 12px;
      color: var(--text);
    }
  `],
})
export class AccessComponent implements OnInit {
  private fb = inject(FormBuilder);
  private confirm = inject(ConfirmService);
  private api = inject(AccessApi);
  private snack = inject(MatSnackBar);

  loading = signal(true);
  showNew = signal(false);
  devices = signal<AccessDevice[]>([]);
  logs = signal<AccessLog[]>([]);

  simDeviceId = '';
  simCode = '';
  simResult = signal<AccessCheckResponse | null>(null);

  apiBase = location.origin + '/api/v1';

  newForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    location: [''],
    ipAddress: [''],
    vendor: ['GENERIC' as 'GENERIC'],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.listDevices().subscribe(d => {
      this.devices.set(d);
      this.loading.set(false);
    });
    this.api.logs(0, 100).subscribe(p => this.logs.set(p.content));
  }

  toggleNew(): void { this.showNew.update(v => !v); }

  createDevice(): void {
    if (this.newForm.invalid) return;
    this.api.createDevice(this.newForm.value as any).subscribe({
      next: () => {
        this.snack.open('Device added.', 'OK', { duration: 2000 });
        this.newForm.reset({ vendor: 'GENERIC' });
        this.showNew.set(false);
        this.load();
      },
    });
  }

  toggleActive(d: AccessDevice): void {
    this.api.updateDevice(d.id, { active: !d.active }).subscribe(() => this.load());
  }

  async rotate(d: AccessDevice): Promise<void> {
    const ok = await this.confirm.warn({ title: 'Rotate the API token?', message: 'The current token stops working immediately. You\'ll need to update the device\'s configuration with the new token.', confirmLabel: 'Rotate token' });
    if (!ok) return;
    this.api.rotateToken(d.id).subscribe(() => {
      this.snack.open('Token rotated.', 'OK', { duration: 2000 });
      this.load();
    });
  }

  useInSimulator(d: AccessDevice): void {
    this.simDeviceId = d.id;
  }

  async deleteDevice(d: AccessDevice): Promise<void> {
    const ok = await this.confirm.danger({ title: 'Delete this device?', itemName: d.name, message: 'The device can no longer authenticate scans. Members trying to use it will be denied access.', confirmLabel: 'Delete device' });
    if (!ok) return;
    this.api.deleteDevice(d.id).subscribe(() => {
      this.snack.open('Device deleted.', 'OK', { duration: 2000 });
      this.load();
    });
  }

  copyToken(token: string): void {
    navigator.clipboard.writeText(token).then(() =>
      this.snack.open('Copied.', 'OK', { duration: 1500 }));
  }

  simulate(): void {
    const device = this.devices().find(d => d.id === this.simDeviceId);
    if (!device) return;
    this.api.simulateCheck(device.secretToken, this.simCode.trim().toUpperCase()).subscribe({
      next: r => {
        this.simResult.set(r);
        // Refresh logs so new entry appears under the Logs tab
        this.api.logs(0, 100).subscribe(p => this.logs.set(p.content));
      },
      error: err => {
        this.simResult.set({
          allowed: false,
          reason: 'ERROR',
          message: err?.error?.detail || 'Network or server error',
          memberName: undefined, validUntil: undefined,
        });
      },
    });
  }

  formatTime(iso?: string): string {
    if (!iso) return '';
    return new Date(iso).toLocaleString();
  }
  formatDateTime(iso: string): string {
    return new Date(iso).toLocaleString();
  }
}
