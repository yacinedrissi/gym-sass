import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export type AlertSeverity = 'INFO' | 'WARNING' | 'ERROR' | 'SUCCESS';

export type AlertKind =
  | 'SUBSCRIPTION_EXPIRING' | 'SUBSCRIPTION_EXPIRED'
  | 'MEMBER_SUSPENDED' | 'MEMBER_REACTIVATED'
  | 'PAYMENT_RECEIVED' | 'PAYMENT_FAILED'
  | 'PLATFORM_INVOICE_DUE' | 'PLATFORM_INVOICE_PAID'
  | 'TENANT_SUSPENDED' | 'SECURITY_LOGIN_LOCKED' | 'OTHER';

export interface AlertItem {
  id: string;
  severity: AlertSeverity;
  kind: AlertKind;
  title: string;
  message: string;
  linkPath?: string;
  relatedId?: string;
  readAt?: string;
  createdAt: string;
}

export interface AlertFeed {
  items: AlertItem[];
  unreadCount: number;
}

@Injectable({ providedIn: 'root' })
export class AlertsApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/alerts`;

  list(page = 0, size = 20): Observable<AlertFeed> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<AlertFeed>(this.base, { params });
  }

  unreadCount(): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(`${this.base}/unread-count`);
  }

  markAllRead(): Observable<void> {
    return this.http.post<void>(`${this.base}/read-all`, {});
  }

  markRead(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/read`, {});
  }
}
