import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Member, MemberStats, Page } from '../models/models';

export interface CreateMember {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: Member['gender'];
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  notes?: string;
  joinedAt?: string;
  // Optional: subscribe to a plan immediately + bill
  planId?: string;
  paid?: boolean;
  paymentMethod?: 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'OTHER';
}

export interface SubscribeRequest {
  planId: string;
  startDate?: string;
  paid?: boolean;
  paymentMethod?: 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'OTHER';
}

@Injectable({ providedIn: 'root' })
export class MemberApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/members`;

  list(opts: { page?: number; size?: number; search?: string } = {}): Observable<Page<Member>> {
    let params = new HttpParams()
      .set('page', String(opts.page ?? 0))
      .set('size', String(opts.size ?? 20));
    if (opts.search) params = params.set('search', opts.search);
    return this.http.get<Page<Member>>(this.base, { params });
  }

  get(id: string): Observable<Member> {
    return this.http.get<Member>(`${this.base}/${id}`);
  }

  create(body: CreateMember): Observable<Member> {
    return this.http.post<Member>(this.base, body);
  }

  update(id: string, body: Partial<Member>): Observable<Member> {
    return this.http.put<Member>(`${this.base}/${id}`, body);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  stats(): Observable<MemberStats> {
    return this.http.get<MemberStats>(`${this.base}/stats`);
  }

  /** Assign a plan to an existing member, creating a Subscription + Invoice. */
  subscribe(id: string, body: SubscribeRequest): Observable<Member> {
    return this.http.post<Member>(`${this.base}/${id}/subscribe`, body);
  }

  suspend(id: string): Observable<Member> {
    return this.http.post<Member>(`${this.base}/${id}/suspend`, {});
  }

  activate(id: string): Observable<Member> {
    return this.http.post<Member>(`${this.base}/${id}/activate`, {});
  }
}
