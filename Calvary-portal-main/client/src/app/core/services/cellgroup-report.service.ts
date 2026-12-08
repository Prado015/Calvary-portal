import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { MemberRecord } from './member.service';

export type ActivityStatus = 'scheduled' | 'completed' | 'cancelled';
export interface ActivityRecord {
  _id: string; date: string; type: string; attendeeCount: number; remarks: string;
  absentMembers: { _id: string; firstName: string; lastName: string }[];
  // Optional extras — records saved before these existed simply don't have them (they count as completed).
  title?: string; startTime?: string; venue?: string; description?: string; status?: ActivityStatus;
}
export interface FundRecord {
  _id: string; year: number; month: number; amount: number; dateSubmitted: string; remarks: string;
}
export interface CellgroupAppearance {
  logoUrl: string; backgroundImageUrl: string; backgroundPreset: string; backgroundPosition: string;
  backgroundSize: 'cover' | 'contain' | 'auto'; overlayEnabled: boolean; overlayOpacity: number; blur: number;
  motto: string; scriptureReference: string;
}
export interface LeaderRow { name: string; role: string; memberId: string | null; photoUrl: string; contact: string; email: string; }
export interface CellgroupReport {
  year: number; today: string;
  activityTypes: string[]; activityStatuses: ActivityStatus[];
  canManage: boolean; canSeeFinance: boolean;
  cellgroup: {
    _id: string; name: string; department: { _id: string; name: string; slug: string };
    leaderName: string; assistantLeaders: string[]; description: string; appearance: CellgroupAppearance; presets: string[];
  };
  leadership: LeaderRow[];
  members: { male: MemberRecord[]; female: MemberRecord[]; unspecified: MemberRecord[] };
  activities: ActivityRecord[];
  upcoming: ActivityRecord[];
  recentActivities: ActivityRecord[];
  funds: FundRecord[];
  summary: {
    roster: number; active: number; sundayGoer: number; bibleStudy: number; inactive: number; otherChurch: number; needsFollowup: number;
    meetings: number; avgAttendance: number; latestAttendance: { date: string; count: number } | null; scheduled: number;
    fundTotal: number; fundPrevTotal: number; fundMonthsRecorded: number;
  };
}

@Injectable({ providedIn: 'root' })
export class CellgroupReportService {
  constructor(private http: HttpClient) {}

  get(cellgroupId: string, year: number): Observable<CellgroupReport> {
    return this.http.get<CellgroupReport>(`/api/cellgroup-reports/${cellgroupId}`, { params: { year: String(year) } });
  }

  addActivity(cellgroupId: string, payload: any): Observable<ActivityRecord> {
    return this.http.post<{ data: ActivityRecord }>(`/api/cellgroup-reports/${cellgroupId}/activities`, payload).pipe(map((r) => r.data));
  }
  updateActivity(id: string, payload: any): Observable<ActivityRecord> {
    return this.http.put<{ data: ActivityRecord }>(`/api/cellgroup-reports/activities/${id}`, payload).pipe(map((r) => r.data));
  }
  deleteActivity(id: string): Observable<void> {
    return this.http.delete<void>(`/api/cellgroup-reports/activities/${id}`);
  }

  saveFund(cellgroupId: string, payload: { year: number; month: number; amount: number | string | null; dateSubmitted: string; remarks: string }): Observable<unknown> {
    return this.http.put(`/api/cellgroup-reports/${cellgroupId}/funds`, payload);
  }

  /** Description, motto, scripture reference and header display settings. Only the fields you send change. */
  updateAppearance(cellgroupId: string, payload: Record<string, unknown>): Observable<{ description: string; appearance: CellgroupAppearance }> {
    return this.http.put<{ data: { description: string; appearance: CellgroupAppearance } }>(`/api/cellgroups/${cellgroupId}/appearance`, payload).pipe(map((r) => r.data));
  }
  /** Raw image bytes (JPG / PNG / WebP) — not Base64 JSON. */
  uploadImage(cellgroupId: string, kind: 'background' | 'logo', file: File): Observable<CellgroupAppearance> {
    return this.http.put<{ data: { appearance: CellgroupAppearance } }>(`/api/cellgroups/${cellgroupId}/image/${kind}`, file, { headers: { 'Content-Type': file.type } }).pipe(map((r) => r.data.appearance));
  }
  deleteImage(cellgroupId: string, kind: 'background' | 'logo'): Observable<CellgroupAppearance> {
    return this.http.delete<{ data: { appearance: CellgroupAppearance } }>(`/api/cellgroups/${cellgroupId}/image/${kind}`).pipe(map((r) => r.data.appearance));
  }

  updateLeaders(cellgroupId: string, payload: { leaderName: string; assistantLeaders: string[] }): Observable<unknown> {
    return this.http.put(`/api/cellgroups/${cellgroupId}`, payload);
  }
}
