import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Invoice, Member, Subscription } from '../models/models';
import { Booking } from './class.api';

export interface WhoAmIResponse {
  memberId: string;
  memberCode: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  status: string;
}

@Injectable({ providedIn: 'root' })
export class MeApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/me`;

  whoami(): Observable<WhoAmIResponse> {
    return this.http.get<WhoAmIResponse>(`${this.base}/whoami`);
  }

  profile(): Observable<Member> {
    return this.http.get<Member>(`${this.base}/profile`);
  }

  subscriptions(): Observable<Subscription[]> {
    return this.http.get<Subscription[]>(`${this.base}/subscriptions`);
  }

  invoices(): Observable<Invoice[]> {
    return this.http.get<Invoice[]>(`${this.base}/invoices`);
  }

  bookings(): Observable<Booking[]> {
    return this.http.get<Booking[]>(`${this.base}/bookings`);
  }
}
