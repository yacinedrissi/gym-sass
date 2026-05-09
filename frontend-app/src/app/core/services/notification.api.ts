import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Page } from '../models/models';

export type NotificationChannel = 'SMS' | 'EMAIL';
export type NotificationStatus = 'QUEUED' | 'SENT' | 'FAILED';
export type NotificationKind =
  | 'SUBSCRIPTION_EXPIRING'
  | 'SUBSCRIPTION_EXPIRED'
  | 'PAYMENT_FAILED'
  | 'WELCOME'
  | 'MANUAL'
  | 'OTHER';

export interface Notification {
  id: string;
  channel: NotificationChannel;
  kind: NotificationKind;
  memberId?: string;
  recipient: string;
  body: string;
  status: NotificationStatus;
  sentAt?: string;
  providerId?: string;
  errorMessage?: string;
  cost?: number;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/notifications`;

  list(opts: {
    page?: number; size?: number;
    status?: NotificationStatus; kind?: NotificationKind; memberId?: string;
  } = {}): Observable<Page<Notification>> {
    let params = new HttpParams()
      .set('page', String(opts.page ?? 0))
      .set('size', String(opts.size ?? 30));
    if (opts.status) params = params.set('status', opts.status);
    if (opts.kind) params = params.set('kind', opts.kind);
    if (opts.memberId) params = params.set('memberId', opts.memberId);
    return this.http.get<Page<Notification>>(this.base, { params });
  }

  forMember(memberId: string): Observable<Notification[]> {
    return this.http.get<Notification[]>(`${this.base}/by-member/${memberId}`);
  }

  sendSms(memberId: string, body: string): Observable<Notification> {
    return this.http.post<Notification>(`${this.base}/sms`, { memberId, body });
  }

  runExpiryJob(): Observable<string> {
    return this.http.post(`${this.base}/run-expiry-job`, {}, { responseType: 'text' });
  }

  /** Topbar bell summary: recent staff-relevant items + unread count. */
  bell(): Observable<{ unreadCount: number; recent: Notification[] }> {
    return this.http.get<{ unreadCount: number; recent: Notification[] }>(`${this.base}/bell`);
  }

  markRead(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/read`, {});
  }

  markAllRead(): Observable<void> {
    return this.http.post<void>(`${this.base}/read-all`, {});
  }
}
