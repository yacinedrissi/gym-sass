import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export type NotificationKind =
  | 'SUBSCRIPTION_EXPIRING'
  | 'SUBSCRIPTION_EXPIRED'
  | 'PAYMENT_FAILED'
  | 'WELCOME'
  | 'MANUAL'
  | 'OTHER';

export interface Notification {
  id: string;
  kind: NotificationKind;
  memberId?: string;
  recipient: string;
  body: string;
  status: 'QUEUED' | 'SENT' | 'FAILED';
  createdAt: string;
  readAt?: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/notifications`;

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
