import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export type SessionStatus = 'checked-in' | 'checked-out' | 'absent' | 'excused';

export interface AttendanceSession {
  _id: string;
  usherId: string;
  usherName: string;
  usherCode?: string;
  department?: string;
  service?: string;
  section?: string;
  date: string;
  timeIn?: string | null;
  timeOut?: string | null;
  timeInDisplay?: string | null;
  timeOutDisplay?: string | null;
  durationMinutes?: number | null;
  status: SessionStatus;
  isLate?: boolean;
  isManualEntry?: boolean;
  editedBy?: string;
  editReason?: string;
}

export interface FinalizeResult { count: number; message?: string; }

// The ushers' own check-in / check-out sessions (not the door headcount — that is CounterService).
@Injectable({ providedIn: 'root' })
export class UsherAttendanceService {
  private base = '/api/usher-attendance';
  constructor(private http: HttpClient) {}

  history(params: Record<string, string> = {}): Observable<AttendanceSession[]> {
    return this.http.get<{ data: AttendanceSession[] }>(`${this.base}/history`, { params }).pipe(map((r) => r.data));
  }

  checkIn(payload: { usherId: string; service: string; section: string }): Observable<AttendanceSession> {
    return this.http.post<{ data: AttendanceSession }>(`${this.base}/checkin`, payload).pipe(map((r) => r.data));
  }

  checkOut(sessionId: string): Observable<AttendanceSession> {
    return this.http.post<{ data: AttendanceSession }>(`${this.base}/checkout`, { sessionId }).pipe(map((r) => r.data));
  }

  editTime(id: string, payload: { timeIn?: string; timeOut?: string; reason?: string }): Observable<AttendanceSession> {
    return this.http.patch<{ data: AttendanceSession }>(`${this.base}/${id}/time`, payload).pipe(map((r) => r.data));
  }

  addManual(payload: { usherId: string; service: string; section: string; date?: string; timeIn: string; timeOut?: string; reason?: string }): Observable<AttendanceSession> {
    return this.http.post<{ data: AttendanceSession }>(`${this.base}/manual`, payload).pipe(map((r) => r.data));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  finalize(payload: { service: string; date?: string; force?: boolean }): Observable<FinalizeResult> {
    return this.http.post<FinalizeResult>(`${this.base}/finalize-absentees`, payload);
  }
}

// Same lists the original ushering system used.
export const USHER_SERVICES = ['Sunday Divine Service', 'Sunday Growth Class', 'Wednesday Bible Study', 'Special Event'];
export const USHER_SECTIONS = [
  'Assembling Chairs', 'Assist Parking', 'Assist Traffic', 'Guiding Usher – Ladies Side', 'Guiding Usher – Mens Side',
  'Main Entrance Greeter', 'Sunday School Guard', 'Ushers Table', 'General'
];
// Services that have an attendance cutoff, so absences can be finalized for them.
export const FINALIZE_SERVICES = ['Sunday Divine Service', 'Wednesday Bible Study'];

// 'YYYY-MM-DD' on the Manila calendar, whatever the device's timezone is.
export const manilaDate = (offsetDays = 0): string =>
  new Date(Date.now() + offsetDays * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });