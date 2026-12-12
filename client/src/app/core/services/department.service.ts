import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface DepartmentAppearance {
  themePreset: 'default' | 'classic' | 'youth' | 'lm' | 'amm' | 'custom';
  primaryColor: string; accentColor: string; backgroundColor: string; surfaceColor: string;
  logoUrl: string; tagline: string;
  background: {
    type: 'default' | 'image' | 'color' | 'gradient'; imageUrl: string; color: string;
    gradientPreset: 'default' | 'dusk' | 'dawn' | 'forest' | 'ember'; position: string; size: 'cover' | 'contain' | 'auto';
    overlayOpacity: number; blur: number; scope: 'dashboard' | 'portal' | 'sidebar' | 'hero';
  };
  hero: { enabled: boolean; title: string; subtitle: string; description: string; imageUrl: string; position: string; overlayOpacity: number };
}

export interface DepartmentRecord {
  _id: string; name: string; slug: string; description?: string; active?: boolean;
  portalType?: 'ministry' | 'ushering';
  memberCount?: number; cellgroupCount?: number; userCount?: number;
  appearance?: DepartmentAppearance;
}
export interface DepartmentPayload { name: string; slug?: string; description?: string; active?: boolean; portalType?: 'ministry' | 'ushering'; }

@Injectable({ providedIn: 'root' })
export class DepartmentService {
  constructor(private http: HttpClient) {}

  listPublic(): Observable<DepartmentRecord[]> {
    return this.http.get<{ data: DepartmentRecord[] }>('/api/departments/public').pipe(map(r => r.data));
  }

  list(params: Record<string, string> = {}): Observable<DepartmentRecord[]> {
    return this.http.get<{ data: DepartmentRecord[] }>('/api/departments', { params }).pipe(map(r => r.data));
  }

  /** Every department (including inactive ones) with member / cellgroup / user counts. */
  listWithCounts(): Observable<DepartmentRecord[]> {
    return this.list({ active: 'false', withCounts: 'true' });
  }

  getBySlug(slug: string): Observable<DepartmentRecord> {
    return this.http.get<{ data: DepartmentRecord }>(`/api/departments/by-slug/${slug}`).pipe(map(r => r.data));
  }

  create(payload: DepartmentPayload): Observable<DepartmentRecord> {
    return this.http.post<{ data: DepartmentRecord }>('/api/departments', payload).pipe(map(r => r.data));
  }
  update(id: string, payload: Partial<DepartmentPayload>): Observable<DepartmentRecord> {
    return this.http.put<{ data: DepartmentRecord }>(`/api/departments/${id}`, payload).pipe(map(r => r.data));
  }
  remove(id: string): Observable<unknown> {
    return this.http.delete(`/api/departments/${id}`);
  }

  /** Appearance & Branding. Only the fields you send change; `{ reset: true }` returns to the department preset. */
  saveAppearance(id: string, payload: Record<string, unknown>): Observable<DepartmentRecord> {
    return this.http.put<{ data: DepartmentRecord }>(`/api/departments/${id}/appearance`, payload).pipe(map(r => r.data));
  }
  /** Raw image bytes (JPG / PNG / WebP) — the server checks the real file type. */
  uploadImage(id: string, kind: 'logo' | 'background' | 'hero', file: Blob): Observable<DepartmentRecord> {
    return this.http.put<{ data: DepartmentRecord }>(`/api/departments/${id}/image/${kind}`, file, { headers: { 'Content-Type': file.type } }).pipe(map(r => r.data));
  }
  deleteImage(id: string, kind: 'logo' | 'background' | 'hero'): Observable<DepartmentRecord> {
    return this.http.delete<{ data: DepartmentRecord }>(`/api/departments/${id}/image/${kind}`).pipe(map(r => r.data));
  }
}
