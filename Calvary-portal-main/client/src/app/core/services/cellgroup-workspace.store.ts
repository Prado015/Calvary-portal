import { Injectable, computed, inject, signal } from '@angular/core';
import { CellgroupAppearance, ActivityRecord, CellgroupReport, CellgroupReportService, FundRecord } from './cellgroup-report.service';
import { MemberRecord } from './member.service';
import { AuthService } from './auth.service';
import { PermissionsService } from './permissions.service';
import { isHeld, monthlyAttendance } from '../utils/cellgroup-stats';

export type ActivityDialogMode = 'activity' | 'attendance';

/**
 * Everything the cellgroup workspace (header, tabs and dialogs) shares. Provided by the workspace shell, so each
 * opened cellgroup has its own state; switching tabs keeps it, and any save calls reload() so every tab updates together.
 */
@Injectable()
export class CellgroupWorkspaceStore {
  private api = inject(CellgroupReportService);
  private auth = inject(AuthService);
  private permissions = inject(PermissionsService);

  cellgroupId = signal('');
  slug = signal('');
  year = signal(new Date().getFullYear());
  yearOptions = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() + 1 - i);

  report = signal<CellgroupReport | null>(null);
  loading = signal(true);
  error = signal('');
  /** Unsaved header look from the background drawer — shown live, never persisted until Save. */
  previewAppearance = signal<CellgroupAppearance | null>(null);

  // ───── permissions (the server enforces the same rules) ─────
  canEdit = computed(() => this.report()?.canManage ?? this.permissions.canManage(this.auth.user()));
  canSeeFinance = computed(() => this.report()?.canSeeFinance ?? false);
  isSystemAdmin = computed(() => this.permissions.isSystemAdmin(this.auth.user()));

  // ───── derived data ─────
  members = computed<MemberRecord[]>(() => {
    const m = this.report()?.members;
    return m ? [...m.male, ...m.female, ...m.unspecified].sort((a, b) => (a.lastName + a.firstName).localeCompare(b.lastName + b.firstName)) : [];
  });
  activities = computed<ActivityRecord[]>(() => this.report()?.activities || []);
  held = computed(() => this.activities().filter(isHeld));
  monthly = computed(() => monthlyAttendance(this.activities()));
  funds = computed<FundRecord[]>(() => this.report()?.funds || []);

  // ───── dialogs / drawers ─────
  memberDialog = signal<{ member: MemberRecord | null } | null>(null);
  activityDialog = signal<{ activity: ActivityRecord | null; mode: ActivityDialogMode } | null>(null);
  fundDialog = signal<{ month: number } | null>(null);
  leadersDialog = signal(false);
  editDialog = signal(false);
  backgroundDrawer = signal(false);
  memberDrawer = signal<MemberRecord | null>(null);
  activityDetail = signal<ActivityRecord | null>(null);
  deleteActivityTarget = signal<ActivityRecord | null>(null);
  deleteMemberTarget = signal<MemberRecord | null>(null);
  toast = signal<{ text: string; kind: 'ok' | 'error' } | null>(null);
  private toastTimer: any;

  openMember(member: MemberRecord | null = null): void { this.memberDialog.set({ member }); }
  openActivity(activity: ActivityRecord | null = null, mode: ActivityDialogMode = 'activity'): void { this.activityDialog.set({ activity, mode }); }
  openFund(month?: number): void { this.fundDialog.set({ month: month || this.nextUnrecordedMonth() }); }
  openLeaders(): void { this.leadersDialog.set(true); }
  openEdit(): void { this.editDialog.set(true); }
  openBackground(): void { this.backgroundDrawer.set(true); }
  openMemberDrawer(m: MemberRecord): void { this.memberDrawer.set(m); }
  showActivity(a: ActivityRecord): void { this.activityDetail.set(a); }

  notify(text: string, kind: 'ok' | 'error' = 'ok'): void {
    this.toast.set({ text, kind });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 4000);
  }

  private nextUnrecordedMonth(): number {
    const have = new Set(this.funds().filter((f) => f.year === this.year()).map((f) => f.month));
    const thisYear = this.year() === new Date().getFullYear();
    const limit = thisYear ? new Date().getMonth() + 1 : 12;
    for (let m = 1; m <= limit; m++) if (!have.has(m)) return m;
    return thisYear ? new Date().getMonth() + 1 : 1;
  }

  // ───── loading ─────
  init(cellgroupId: string, slug: string, year?: number): void {
    const changed = this.cellgroupId() !== cellgroupId;
    this.cellgroupId.set(cellgroupId);
    this.slug.set(slug);
    if (year) this.year.set(year);
    if (changed || !this.report()) this.load();
  }

  /** Full load with the spinner (first open, or a different cellgroup). */
  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.fetch();
  }
  /** Quiet reload after a save — the page stays on screen while fresh numbers arrive. */
  reload(): void { this.fetch(); }

  setYear(y: number): void {
    if (y === this.year()) return;
    this.year.set(y);
    this.reload();
  }

  private fetch(): void {
    this.api.get(this.cellgroupId(), this.year()).subscribe({
      next: (r) => { this.report.set(r); this.loading.set(false); },
      error: (e) => { this.error.set(e.error?.message || 'Could not load this cellgroup.'); this.loading.set(false); }
    });
  }
}
