import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export type MetricKind =
  | 'WEIGHT' | 'BODY_FAT_PCT' | 'MUSCLE_MASS' | 'BMI'
  | 'WAIST' | 'CHEST' | 'HIPS' | 'ARM' | 'THIGH' | 'NECK'
  | 'RESTING_HR' | 'BLOOD_PRESSURE_SYS' | 'BLOOD_PRESSURE_DIA' | 'OTHER';

export interface BodyMetric {
  id: string;
  memberId: string;
  kind: MetricKind;
  value: number;
  unit: string;
  recordedOn: string;
  notes?: string;
}

export interface SnapshotResponse {
  latest: { [K in MetricKind]?: BodyMetric };
}

export interface CreateMetricRequest {
  memberId: string;
  kind: MetricKind;
  value: number;
  unit: string;
  recordedOn: string;
  notes?: string;
}

@Injectable({ providedIn: 'root' })
export class BodyMetricApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/metrics`;

  byMember(memberId: string, opts: { kind?: MetricKind; from?: string; to?: string } = {}): Observable<BodyMetric[]> {
    let params = new HttpParams();
    if (opts.kind) params = params.set('kind', opts.kind);
    if (opts.from) params = params.set('from', opts.from);
    if (opts.to) params = params.set('to', opts.to);
    return this.http.get<BodyMetric[]>(`${this.base}/by-member/${memberId}`, { params });
  }

  snapshot(memberId: string): Observable<SnapshotResponse> {
    return this.http.get<SnapshotResponse>(`${this.base}/by-member/${memberId}/snapshot`);
  }

  create(body: CreateMetricRequest): Observable<BodyMetric> {
    return this.http.post<BodyMetric>(this.base, body);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
