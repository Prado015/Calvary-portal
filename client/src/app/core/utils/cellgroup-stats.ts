import { ActivityRecord, CellgroupAppearance } from '../services/cellgroup-report.service';
import { MemberRecord } from '../services/member.service';

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Records saved before `status` existed have none — they all happened. */
export const statusOf = (a: { status?: string }): string => a.status || 'completed';
export const isHeld = (a: { status?: string }): boolean => statusOf(a) === 'completed';

export interface MonthStat { month: number; label: string; sessions: number; total: number; avg: number | null; }

/** One row per month. `avg` is null when nothing was recorded — that is NOT the same as an average of zero. */
export function monthlyAttendance(activities: ActivityRecord[]): MonthStat[] {
  return MONTHS_SHORT.map((label, i) => {
    const rows = activities.filter((a) => isHeld(a) && parseInt(a.date.slice(5, 7), 10) === i + 1);
    const total = rows.reduce((n, a) => n + a.attendeeCount, 0);
    return { month: i + 1, label, sessions: rows.length, total, avg: rows.length ? Math.round((total / rows.length) * 10) / 10 : null };
  });
}

/** Members who are expected at meetings (inactive / other-church members are not counted as absent). */
export const isExpected = (m: { status?: string }): boolean => m.status !== 'inactive' && m.status !== 'other_church';

export interface MemberAttendance {
  held: number; present: number; absent: number; pct: number | null;
  rows: { date: string; label: string; present: boolean }[];
}
/** Based on the activity log: a member not listed as absent counts as present. Percentage only once there are 3+ activities. */
export function memberAttendance(member: Pick<MemberRecord, '_id' | 'status'>, activities: ActivityRecord[]): MemberAttendance {
  const held = activities.filter(isHeld).sort((a, b) => (a.date < b.date ? 1 : -1));
  const rows = held.map((a) => ({
    date: a.date, label: a.title || a.type, present: !a.absentMembers.some((m) => m._id === member._id)
  }));
  const present = rows.filter((r) => r.present).length;
  const counted = isExpected(member) && held.length >= 3;
  return { held: held.length, present, absent: held.length - present, pct: counted ? Math.round((present / held.length) * 100) : null, rows };
}

export const money = (n: number): string => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function initials(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '•';
}

// ───── header backgrounds ─────
export const PRESET_BACKGROUNDS = [
  { id: 'sunrise-mountains', label: 'Sunrise mountains', url: '/backgrounds/sunrise-mountains.svg' },
  { id: 'lake-dawn', label: 'Lake at dawn', url: '/backgrounds/lake-dawn.svg' },
  { id: 'night-sky', label: 'Night sky', url: '/backgrounds/night-sky.svg' },
  { id: 'golden-field', label: 'Golden field', url: '/backgrounds/golden-field.svg' }
];
export const DEFAULT_APPEARANCE: CellgroupAppearance = {
  logoUrl: '', backgroundImageUrl: '', backgroundPreset: '', backgroundPosition: '50% 50%', backgroundSize: 'cover',
  overlayEnabled: true, overlayOpacity: 35, blur: 0, motto: '', scriptureReference: ''
};
/** Uploaded image > chosen preset > default image. 'none' = no image at all. */
export function backgroundUrl(a: Pick<CellgroupAppearance, 'backgroundImageUrl' | 'backgroundPreset'>): string {
  if (a.backgroundImageUrl) return a.backgroundImageUrl;
  if (a.backgroundPreset === 'none') return '';
  return (PRESET_BACKGROUNDS.find((p) => p.id === a.backgroundPreset) || PRESET_BACKGROUNDS[0]).url;
}
