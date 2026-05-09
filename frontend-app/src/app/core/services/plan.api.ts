import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { MembershipPlan, Subscription } from '../models/models';

/** Plan-shaped response from the backend with a few extra computed fields. */
export interface PlanWithStats extends MembershipPlan {
  /** Number of active subscriptions tied to this plan. Used by the UI to
   *  decide whether to allow delete (only when zero). */
  activeSubscriptions: number;
}

export interface CreatePlanBody {
  name: string;
  description?: string;
  price: number;
  currency: string;
  billingInterval: MembershipPlan['billingInterval'];
  intervalCount: number;
  trialDays?: number;
}
export type UpdatePlanBody = Partial<CreatePlanBody>;

@Injectable({ providedIn: 'root' })
export class PlanApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/plans`;

  list(activeOnly = true): Observable<PlanWithStats[]> {
    return this.http.get<PlanWithStats[]>(`${this.base}?activeOnly=${activeOnly}`);
  }
  create(body: CreatePlanBody): Observable<PlanWithStats> {
    return this.http.post<PlanWithStats>(this.base, body);
  }
  update(id: string, body: UpdatePlanBody): Observable<PlanWithStats> {
    return this.http.put<PlanWithStats>(`${this.base}/${id}`, body);
  }
  activate(id: string): Observable<PlanWithStats> {
    return this.http.post<PlanWithStats>(`${this.base}/${id}/activate`, {});
  }
  deactivate(id: string): Observable<PlanWithStats> {
    return this.http.post<PlanWithStats>(`${this.base}/${id}/deactivate`, {});
  }
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class SubscriptionApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/subscriptions`;

  byMember(memberId: string): Observable<Subscription[]> {
    return this.http.get<Subscription[]>(`${this.base}/by-member/${memberId}`);
  }
  subscribe(memberId: string, planId: string, paymentMethodId?: string): Observable<Subscription> {
    return this.http.post<Subscription>(this.base, { memberId, planId, paymentMethodId });
  }
  cancel(id: string, immediate = false): Observable<Subscription> {
    return this.http.post<Subscription>(`${this.base}/${id}/cancel?immediate=${immediate}`, {});
  }
}

@Injectable({ providedIn: 'root' })
export class CheckInApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/checkins`;

  create(memberId: string, method = 'MANUAL'): Observable<unknown> {
    return this.http.post(this.base, { memberId, method });
  }
  byMember(memberId: string) {
    return this.http.get(`${this.base}/by-member/${memberId}`);
  }
}
