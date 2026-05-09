import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export type CommissionType = 'PERCENTAGE' | 'FLAT';
export type PTSessionStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface Trainer {
  id: string;
  userId: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  bio?: string;
  specialties?: string;
  defaultSessionPrice?: number;
  commissionType: CommissionType;
  commissionValue: number;
  active: boolean;
  activeMemberCount: number;
  upcomingSessionCount: number;
}

export interface Assignment {
  id: string;
  memberId: string;
  trainerId: string;
  memberName?: string;
  trainerName?: string;
  startDate: string;
  endDate?: string;
  notes?: string;
}

export interface PTSession {
  id: string;
  memberId: string;
  memberName?: string;
  trainerId: string;
  trainerName?: string;
  startsAt: string;
  durationMinutes: number;
  price: number;
  currency: string;
  commissionType: CommissionType;
  commissionValue: number;
  trainerPayout?: number;
  status: PTSessionStatus;
  notes?: string;
  completedAt?: string;
  cancelledAt?: string;
}

export interface TrainerEarnings {
  trainerId: string;
  trainerName?: string;
  completedCount: number;
  noShowCount: number;
  cancelledCount: number;
  grossRevenue: number;
  trainerPayout: number;
  gymRevenue: number;
  currency: string;
}

@Injectable({ providedIn: 'root' })
export class TrainingApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/training`;

  // --- Trainers ---
  listTrainers(): Observable<Trainer[]> { return this.http.get<Trainer[]>(`${this.base}/trainers`); }
  getTrainer(id: string): Observable<Trainer> { return this.http.get<Trainer>(`${this.base}/trainers/${id}`); }
  createTrainer(body: any): Observable<Trainer> { return this.http.post<Trainer>(`${this.base}/trainers`, body); }
  updateTrainer(id: string, body: any): Observable<Trainer> { return this.http.put<Trainer>(`${this.base}/trainers/${id}`, body); }

  // --- Assignments ---
  assign(body: { memberId: string; trainerId: string; startDate?: string; notes?: string }): Observable<Assignment> {
    return this.http.post<Assignment>(`${this.base}/assignments`, body);
  }
  unassign(id: string): Observable<void> { return this.http.delete<void>(`${this.base}/assignments/${id}`); }
  trainerMembers(trainerId: string): Observable<Assignment[]> {
    return this.http.get<Assignment[]>(`${this.base}/trainers/${trainerId}/members`);
  }
  memberAssignments(memberId: string): Observable<Assignment[]> {
    return this.http.get<Assignment[]>(`${this.base}/members/${memberId}/assignments`);
  }

  // --- Sessions ---
  createSession(body: any): Observable<PTSession> { return this.http.post<PTSession>(`${this.base}/sessions`, body); }
  complete(id: string): Observable<PTSession> { return this.http.post<PTSession>(`${this.base}/sessions/${id}/complete`, {}); }
  noShow(id: string): Observable<PTSession> { return this.http.post<PTSession>(`${this.base}/sessions/${id}/no-show`, {}); }
  cancel(id: string): Observable<PTSession> { return this.http.post<PTSession>(`${this.base}/sessions/${id}/cancel`, {}); }
  sessions(opts: { from: string; to: string; trainerId?: string; memberId?: string }): Observable<PTSession[]> {
    let params = new HttpParams().set('from', opts.from).set('to', opts.to);
    if (opts.trainerId) params = params.set('trainerId', opts.trainerId);
    if (opts.memberId) params = params.set('memberId', opts.memberId);
    return this.http.get<PTSession[]>(`${this.base}/sessions`, { params });
  }

  // --- Earnings ---
  earnings(from: string, to: string): Observable<TrainerEarnings[]> {
    return this.http.get<TrainerEarnings[]>(`${this.base}/earnings`,
      { params: new HttpParams().set('from', from).set('to', to) });
  }
  trainerEarnings(trainerId: string, from: string, to: string): Observable<TrainerEarnings> {
    return this.http.get<TrainerEarnings>(`${this.base}/trainers/${trainerId}/earnings`,
      { params: new HttpParams().set('from', from).set('to', to) });
  }
}
