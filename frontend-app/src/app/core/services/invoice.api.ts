import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Invoice, InvoiceLineItem, InvoiceStatus, Page, PaymentMethod } from '../models/models';

export interface CreateInvoiceRequest {
  memberId: string;
  subscriptionId?: string;
  currency: string;
  issuedAt: string;        // YYYY-MM-DD
  dueAt?: string;
  billedToName?: string;
  billedToEmail?: string;
  billedToAddress?: string;
  billedToTaxId?: string;
  lineItems: Omit<InvoiceLineItem, 'id' | 'position' | 'lineSubtotal' | 'lineTax' | 'lineTotal'>[];
  discount?: number;
  notes?: string;
  terms?: string;
  locale?: 'en' | 'fr' | 'ar';
}

export type UpdateInvoiceRequest = Partial<CreateInvoiceRequest>;

export interface RecordPaymentRequest {
  amount: number;
  method: PaymentMethod;
  reference?: string;
}

@Injectable({ providedIn: 'root' })
export class InvoiceApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/invoices`;

  list(opts: {
    page?: number;
    size?: number;
    status?: InvoiceStatus;
    memberId?: string;
    from?: string;
    to?: string;
  } = {}): Observable<Page<Invoice>> {
    let params = new HttpParams()
      .set('page', String(opts.page ?? 0))
      .set('size', String(opts.size ?? 20));
    if (opts.status) params = params.set('status', opts.status);
    if (opts.memberId) params = params.set('memberId', opts.memberId);
    if (opts.from) params = params.set('from', opts.from);
    if (opts.to) params = params.set('to', opts.to);
    return this.http.get<Page<Invoice>>(this.base, { params });
  }

  get(id: string): Observable<Invoice> {
    return this.http.get<Invoice>(`${this.base}/${id}`);
  }

  create(body: CreateInvoiceRequest): Observable<Invoice> {
    return this.http.post<Invoice>(this.base, body);
  }

  update(id: string, body: UpdateInvoiceRequest): Observable<Invoice> {
    return this.http.put<Invoice>(`${this.base}/${id}`, body);
  }

  issue(id: string): Observable<Invoice> {
    return this.http.post<Invoice>(`${this.base}/${id}/issue`, {});
  }

  recordPayment(id: string, body: RecordPaymentRequest): Observable<Invoice> {
    return this.http.post<Invoice>(`${this.base}/${id}/record-payment`, body);
  }

  voidInvoice(id: string): Observable<Invoice> {
    return this.http.post<Invoice>(`${this.base}/${id}/void`, {});
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  /** Returns the PDF as a Blob the browser can download. */
  pdf(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/pdf`, {
      responseType: 'blob',
      headers: { Accept: 'application/pdf' },
    });
  }

  /** Read whether Stripe is configured + the publishable key for Elements. */
  paymentConfig(): Observable<{ stripeEnabled: boolean; publishableKey: string }> {
    return this.http.get<{ stripeEnabled: boolean; publishableKey: string }>(
      `${this.base}/payment-config`,
    );
  }

  /** Create a PaymentIntent server-side for this invoice; returns its
   *  client_secret which the frontend uses with Stripe Elements. */
  payOnline(id: string): Observable<{ clientSecret: string; invoiceNumber: string }> {
    return this.http.post<{ clientSecret: string; invoiceNumber: string }>(
      `${this.base}/${id}/pay-online`, {},
    );
  }
}
