import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export interface KioskCheckInResponse {
  success: boolean;
  memberName: string | null;
  memberCode: string;
  memberStatus: string | null;
  message: string;
  checkedInAt: string | null;
  todayCheckins: number;
}

@Injectable({ providedIn: 'root' })
export class KioskApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/kiosk`;

  /**
   * Submit a member code for check-in. The kiosk page is unauthenticated;
   * we identify the gym via the X-Tenant-Slug header instead.
   */
  checkIn(memberCode: string, tenantSlug: string): Observable<KioskCheckInResponse> {
    const headers = new HttpHeaders({ 'X-Tenant-Slug': tenantSlug });
    return this.http.post<KioskCheckInResponse>(
      `${this.base}/checkin`,
      { memberCode },
      { headers }
    );
  }
}
