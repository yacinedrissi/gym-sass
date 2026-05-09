import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Page } from '../models/models';

export interface Gym {
  id: string;
  name: string;
  slug: string;
  city?: string;
  country?: string;
  currency?: string;
  timezone?: string;
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED';
  platformPlan?: string;
  platformMonthlyFee?: number;
  lastPaymentAt?: string;
  nextPaymentDueAt?: string;
  suspendedAt?: string;
  billingNote?: string;
}

export interface CreateGymRequest {
  name: string;
  slug: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  contactEmail?: string;
  currency?: string;
  timezone?: string;
  ownerEmail: string;
  ownerPassword: string;
  ownerFirstName: string;
  ownerLastName: string;
}

export interface PlatformStats {
  totalGyms: number;
  totalUsers: number;
  activeSubscriptions: number;
  revenueLast30Days: number;
}

@Injectable({ providedIn: 'root' })
export class AdminGymApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admin/gyms`;

  list(opts: { page?: number; size?: number; search?: string } = {}): Observable<Page<Gym>> {
    let params = new HttpParams()
      .set('page', String(opts.page ?? 0))
      .set('size', String(opts.size ?? 20));
    if (opts.search) params = params.set('search', opts.search);
    return this.http.get<Page<Gym>>(this.base, { params });
  }

  get(id: string): Observable<Gym> {
    return this.http.get<Gym>(`${this.base}/${id}`);
  }

  create(req: CreateGymRequest): Observable<Gym> {
    return this.http.post<Gym>(this.base, req);
  }

  suspend(id: string): Observable<Gym> {
    return this.http.post<Gym>(`${this.base}/${id}/suspend`, {});
  }

  activate(id: string): Observable<Gym> {
    return this.http.post<Gym>(`${this.base}/${id}/activate`, {});
  }
}

@Injectable({ providedIn: 'root' })
export class AdminStatsApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admin/stats`;

  overview(): Observable<PlatformStats> {
    return this.http.get<PlatformStats>(this.base);
  }
}
