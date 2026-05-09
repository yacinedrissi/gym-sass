import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Page, Role, User } from '../models/models';

export interface CreateUserRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  roles: Role[];
  tenantId?: string;
}

@Injectable({ providedIn: 'root' })
export class AdminUserApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/users`;

  list(opts: { page?: number; size?: number; search?: string } = {}): Observable<Page<User>> {
    let params = new HttpParams()
      .set('page', String(opts.page ?? 0))
      .set('size', String(opts.size ?? 20));
    if (opts.search) params = params.set('search', opts.search);
    return this.http.get<Page<User>>(this.base, { params });
  }

  create(body: CreateUserRequest): Observable<User> {
    return this.http.post<User>(this.base, body);
  }

  update(id: string, body: { roles?: Role[]; enabled?: boolean }): Observable<User> {
    return this.http.put<User>(`${this.base}/${id}`, body);
  }

  resetPassword(id: string, newPassword: string): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/reset-password`, { newPassword });
  }
}
