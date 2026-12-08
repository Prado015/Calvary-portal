import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface CounterRecord { date: string; members: number; visitors: number; children: number; peak: number; }
export type CounterType = 'members' | 'visitors' | 'children';

// The headcount clicker used at the church door.
@Injectable({ providedIn: 'root' })
export class CounterService {
  constructor(private http: HttpClient) {}

  today(): Observable<CounterRecord> {
    return this.http.get<{ data: CounterRecord }>('/api/attendance/counter').pipe(map(r => r.data));
  }

  add(type: CounterType, delta: number): Observable<CounterRecord> {
    return this.http.post<{ data: CounterRecord }>('/api/attendance/counter/increment', { type, delta }).pipe(map(r => r.data));
  }
}