import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export type Vendor = 'ZKTECO' | 'SUPREMA' | 'HIKVISION' | 'DAHUA' | 'GENERIC' | 'SIMULATOR';

export interface AccessDevice {
  id: string;
  name: string;
  location?: string;
  ipAddress?: string;
  vendor: Vendor;
  secretToken: string;
  active: boolean;
  lastSeenAt?: string;
  createdAt: string;
}

export interface AccessLog {
  id: string;
  deviceId?: string;
  memberId?: string;
  presentedId?: string;
  allowed: boolean;
  reason: string;
  createdAt: string;
}

export interface AccessCheckResponse {
  allowed: boolean;
  reason: string;
  message: string;
  memberName?: string;
  validUntil?: string;
}

interface PageResp<T> {
  content: T[]; totalElements: number; size: number; number: number;
}

@Injectable({ providedIn: 'root' })
export class AccessApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/access`;

  listDevices(): Observable<AccessDevice[]> {
    return this.http.get<AccessDevice[]>(`${this.base}/devices`);
  }
  createDevice(body: Partial<AccessDevice>): Observable<AccessDevice> {
    return this.http.post<AccessDevice>(`${this.base}/devices`, body);
  }
  updateDevice(id: string, body: Partial<AccessDevice>): Observable<AccessDevice> {
    return this.http.put<AccessDevice>(`${this.base}/devices/${id}`, body);
  }
  rotateToken(id: string): Observable<AccessDevice> {
    return this.http.post<AccessDevice>(`${this.base}/devices/${id}/rotate-token`, {});
  }
  deleteDevice(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/devices/${id}`);
  }

  logs(page = 0, size = 50): Observable<PageResp<AccessLog>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResp<AccessLog>>(`${this.base}/logs`, { params });
  }

  /**
   * Simulate a device scan — the same call a real device makes. We send
   * the token via the X-Access-Token header just like a real reader would.
   */
  simulateCheck(deviceToken: string, memberCode: string): Observable<AccessCheckResponse> {
    const headers = new HttpHeaders({ 'X-Access-Token': deviceToken });
    return this.http.post<AccessCheckResponse>(`${this.base}/check`, { memberCode }, { headers });
  }
}
