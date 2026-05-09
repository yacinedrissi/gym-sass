import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export type SessionStatus = 'SCHEDULED' | 'CANCELLED' | 'COMPLETED';
export type BookingStatus = 'CONFIRMED' | 'WAITLISTED' | 'CANCELLED' | 'ATTENDED' | 'NO_SHOW';

export interface GymClass {
  id: string;
  name: string;
  description?: string;
  discipline?: string;
  trainerId?: string;
  dayOfWeek: DayOfWeek;
  startTime: string;       // HH:mm:ss
  durationMinutes: number;
  capacity: number;
  room?: string;
  colorHex: string;
  active: boolean;
}

export interface ClassSession {
  id: string;
  classId: string;
  className: string;
  discipline?: string;
  colorHex: string;
  room?: string;
  trainerId?: string;
  trainerName?: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  bookedCount: number;
  status: SessionStatus;
  memberIsBooked: boolean;
  memberBookingStatus?: string;
}

export interface Booking {
  id: string;
  sessionId: string;
  memberId: string;
  status: BookingStatus;
  bookedAt: string;
  checkedInAt?: string;
  cancelledAt?: string;
  waitlistPosition?: number;
  className?: string;
  startsAt?: string;
  endsAt?: string;
  room?: string;
}

export interface CreateClassRequest {
  name: string;
  description?: string;
  discipline?: string;
  trainerId?: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  durationMinutes: number;
  capacity: number;
  room?: string;
  colorHex?: string;
}

@Injectable({ providedIn: 'root' })
export class ClassApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/classes`;

  list(): Observable<GymClass[]> {
    return this.http.get<GymClass[]>(this.base);
  }

  get(id: string): Observable<GymClass> {
    return this.http.get<GymClass>(`${this.base}/${id}`);
  }

  create(body: CreateClassRequest): Observable<GymClass> {
    return this.http.post<GymClass>(this.base, body);
  }

  update(id: string, body: Partial<CreateClassRequest> & { active?: boolean }): Observable<GymClass> {
    return this.http.put<GymClass>(`${this.base}/${id}`, body);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  schedule(opts: { from?: string; to?: string; memberId?: string } = {}): Observable<ClassSession[]> {
    let params = new HttpParams();
    if (opts.from) params = params.set('from', opts.from);
    if (opts.to) params = params.set('to', opts.to);
    if (opts.memberId) params = params.set('memberId', opts.memberId);
    return this.http.get<ClassSession[]>(`${this.base}/schedule`, { params });
  }

  cancelSession(sessionId: string, reason?: string): Observable<void> {
    let params = new HttpParams();
    if (reason) params = params.set('reason', reason);
    return this.http.post<void>(`${this.base}/sessions/${sessionId}/cancel`, {}, { params });
  }

  sessionBookings(sessionId: string): Observable<Booking[]> {
    return this.http.get<Booking[]>(`${this.base}/sessions/${sessionId}/bookings`);
  }

  book(sessionId: string, memberId: string): Observable<Booking> {
    return this.http.post<Booking>(`${this.base}/sessions/${sessionId}/book`, { memberId });
  }

  cancelBooking(bookingId: string): Observable<Booking> {
    return this.http.post<Booking>(`${this.base}/bookings/${bookingId}/cancel`, {});
  }

  markAttended(bookingId: string): Observable<Booking> {
    return this.http.post<Booking>(`${this.base}/bookings/${bookingId}/attended`, {});
  }

  upcomingByMember(memberId: string): Observable<Booking[]> {
    return this.http.get<Booking[]>(`${this.base}/bookings/by-member/${memberId}`);
  }
}
