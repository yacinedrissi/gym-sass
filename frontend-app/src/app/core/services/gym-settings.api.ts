import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export interface GymSettings {
  id: string;
  name: string;
  slug: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  contactEmail?: string;
  currency?: string;
  timezone?: string;
  logoUrl?: string;
  taxId?: string;
  invoiceHeader?: string;
  invoiceFooter?: string;
}

export interface UpdateGymSettings {
  address?: string;
  city?: string;
  phone?: string;
  contactEmail?: string;
  taxId?: string;
  invoiceHeader?: string;
  invoiceFooter?: string;
}

@Injectable({ providedIn: 'root' })
export class GymSettingsApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/gym`;

  get(): Observable<GymSettings> { return this.http.get<GymSettings>(this.base); }
  update(body: UpdateGymSettings): Observable<GymSettings> { return this.http.put<GymSettings>(this.base, body); }
}
