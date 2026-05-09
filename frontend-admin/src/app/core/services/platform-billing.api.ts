import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Page } from '../models/models';

export type PlatformInvoiceStatus = 'OPEN' | 'PAID' | 'OVERDUE' | 'VOID';

export interface PlatformInvoice {
  id: string;
  gymId: string;
  invoiceNumber: string;
  periodStart: string;
  periodEnd: string;
  amount: number;
  currency: string;
  issuedAt: string;
  dueAt: string;
  paidAt?: string;
  status: PlatformInvoiceStatus;
  notes?: string;
  createdAt: string;
}

export interface IssueInvoiceRequest {
  gymId: string;
  amount: number;
  currency?: string;
  periodStart: string;
  periodEnd: string;
  dueAt: string;
}

@Injectable({ providedIn: 'root' })
export class PlatformBillingApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admin/platform`;

  list(opts: {
    page?: number; size?: number;
    status?: PlatformInvoiceStatus; gymId?: string;
  } = {}): Observable<Page<PlatformInvoice>> {
    let params = new HttpParams()
      .set('page', String(opts.page ?? 0))
      .set('size', String(opts.size ?? 20));
    if (opts.status) params = params.set('status', opts.status);
    if (opts.gymId) params = params.set('gymId', opts.gymId);
    return this.http.get<Page<PlatformInvoice>>(`${this.base}/invoices`, { params });
  }

  forGym(gymId: string): Observable<PlatformInvoice[]> {
    return this.http.get<PlatformInvoice[]>(`${this.base}/invoices/by-gym/${gymId}`);
  }

  issue(body: IssueInvoiceRequest): Observable<PlatformInvoice> {
    return this.http.post<PlatformInvoice>(`${this.base}/invoices`, body);
  }

  markPaid(id: string, note?: string): Observable<PlatformInvoice> {
    return this.http.post<PlatformInvoice>(`${this.base}/invoices/${id}/mark-paid`, { note });
  }

  voidInvoice(id: string): Observable<PlatformInvoice> {
    return this.http.post<PlatformInvoice>(`${this.base}/invoices/${id}/void`, {});
  }

  runDailyCheck(): Observable<string> {
    return this.http.post(`${this.base}/run-daily-check`, {}, { responseType: 'text' });
  }
}
