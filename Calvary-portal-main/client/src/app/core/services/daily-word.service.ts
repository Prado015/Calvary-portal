import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface DailyWord {
  reference: string; text: string; translation: string;
  devotionalMessage: string; backgroundImageUrl: string; readUrl: string;
  source: 'scheduled' | 'curated' | 'fallback';
}
export interface DailyVerseRecord {
  _id: string; reference: string; verseText: string; translation: string;
  publicationDate: string; devotionalMessage: string; backgroundImageUrl: string;
  status: 'draft' | 'published' | 'archived'; readUrl?: string; createdAt?: string; updatedAt?: string;
}
export interface DailyVersePayload {
  reference: string; verseText: string; translation: string; publicationDate: string;
  devotionalMessage?: string; backgroundImageUrl?: string; status?: 'draft' | 'published' | 'archived';
}
export interface DailyWordSettings { mode: 'manual' | 'automatic'; translations: string[]; curatedCount: number; }

// Shown only if the server has never been reachable on this device. It is a real KJV verse, not generated.
export const OFFLINE_VERSE: DailyWord = {
  reference: 'Psalm 119:105', text: 'Thy word is a lamp unto my feet, and a light unto my path.', translation: 'KJV',
  devotionalMessage: '', backgroundImageUrl: '', source: 'fallback',
  readUrl: 'https://www.biblegateway.com/passage/?search=Psalm%20119%3A105&version=KJV'
};

const CACHE_KEY = 'ct_daily_word';

@Injectable({ providedIn: 'root' })
export class DailyWordService {
  constructor(private http: HttpClient) {}

  /** Today's verse (Asia/Manila). The server decides; every ministry gets the same one. */
  today(): Observable<{ date: string; verse: DailyWord }> {
    return this.http.get<{ date: string; data: DailyWord }>('/api/daily-word/today').pipe(map((r) => ({ date: r.date, verse: r.data })));
  }

  /** Last verse this device received, so the card still shows something if the server is briefly unreachable. */
  readCache(): { date: string; verse: DailyWord } | null {
    try { const raw = localStorage.getItem(CACHE_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
  }
  writeCache(date: string, verse: DailyWord): void {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ date, verse })); } catch { /* storage full or blocked — fine */ }
  }

  // ── administration (super admin / head usher) ──
  list(filters: { status?: string; from?: string; to?: string } = {}): Observable<{ today: string; data: DailyVerseRecord[] }> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) params = params.set(k, v); });
    return this.http.get<{ today: string; data: DailyVerseRecord[] }>('/api/daily-word', { params });
  }
  create(payload: DailyVersePayload): Observable<DailyVerseRecord> {
    return this.http.post<{ data: DailyVerseRecord }>('/api/daily-word', payload).pipe(map((r) => r.data));
  }
  update(id: string, payload: Partial<DailyVersePayload>): Observable<DailyVerseRecord> {
    return this.http.put<{ data: DailyVerseRecord }>(`/api/daily-word/${id}`, payload).pipe(map((r) => r.data));
  }
  archive(id: string): Observable<DailyVerseRecord> {
    return this.http.delete<{ data: DailyVerseRecord }>(`/api/daily-word/${id}`).pipe(map((r) => r.data));
  }
  removePermanently(id: string): Observable<unknown> {
    return this.http.delete(`/api/daily-word/${id}`, { params: { permanent: 'true' } });
  }
  settings(): Observable<DailyWordSettings> {
    return this.http.get<{ data: DailyWordSettings }>('/api/daily-word/settings').pipe(map((r) => r.data));
  }
  saveMode(mode: 'manual' | 'automatic'): Observable<DailyWordSettings> {
    return this.http.put<{ data: DailyWordSettings }>('/api/daily-word/settings', { mode }).pipe(map((r) => r.data));
  }
  preview(date: string): Observable<DailyWord> {
    return this.http.get<{ data: DailyWord }>('/api/daily-word/preview', { params: { date } }).pipe(map((r) => r.data));
  }
}
