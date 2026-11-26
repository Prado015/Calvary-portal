import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class VisitorService {
  constructor(private http: HttpClient) {}

  list(params: Record<string, string> = {}): Observable<any[]> {
    return this.http.get<{ data: any[] }>('/api/visitors', { params }).pipe(map(r => r.data));
  }

  create(payload: any): Observable<any> {
    return this.http.post<{ data: any }>('/api/visitors', payload).pipe(map(r => r.data));
  }

  update(id: string, payload: any): Observable<any> {
    return this.http.put<{ data: any }>(`/api/visitors/${id}`, payload).pipe(map(r => r.data));
  }

  /** Send a visitor to a ministry (and optionally a cellgroup). department: '' sends it back to "waiting". Ushering team only. */
  assign(id: string, payload: { department: string; cellgroup?: string }): Observable<any> {
    return this.http.put<{ data: any }>(`/api/visitors/${id}/assign`, payload).pipe(map(r => r.data));
  }

  /** Adds a line to a visitor's follow-up history; can also move them to a new stage / set the next follow-up date. */
  addTimeline(id: string, payload: { title: string; subtitle?: string; stage?: string; nextFollowUpDate?: string | null }): Observable<any> {
    return this.http.post<{ data: any }>(`/api/visitors/${id}/timeline`, payload).pipe(map(r => r.data));
  }
}