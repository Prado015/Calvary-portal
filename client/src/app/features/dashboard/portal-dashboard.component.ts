import { Component, Injector, OnInit, effect, inject, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentStore } from '../../core/services/department-store.service';
import { MemberService, MemberStats } from '../../core/services/member.service';
import { CellgroupService, CellgroupRecord } from '../../core/services/cellgroup.service';
import { VisitorService } from '../../core/services/visitor.service';
import { ServiceService } from '../../core/services/service.service';
import { ActivityService } from '../../core/services/activity.service';
import { PermissionsService } from '../../core/services/permissions.service';
import { describeActivity } from '../../core/utils/activity-text';
import { MemberAttendanceService, CellgroupBreakdownRow } from '../../core/services/member-attendance.service';
import { ChartCardComponent } from '../../shared/components/charts/chart-card.component';
import { DepartmentThemeService } from '../../core/services/department-theme.service';
import { DepartmentHeroComponent } from '../../shared/components/department-hero/department-hero.component';
import { DailyWordPanelComponent } from '../../shared/components/daily-word-panel/daily-word-panel.component';
import { PortalBackgroundComponent } from '../../shared/components/portal-background/portal-background.component';
import { DashboardStatsComponent } from './parts/dashboard-stats.component';
import { QuickActionsComponent } from './parts/quick-actions.component';
import { AttendanceOverviewComponent } from './parts/attendance-overview.component';
import { MemberStatusComponent } from './parts/member-status.component';
import { CellgroupAttendanceTableComponent } from './parts/cellgroup-attendance-table.component';
import { RecentVisitorsComponent } from './parts/recent-visitors.component';

const todayStr = () => new Date().toISOString().split('T')[0];

// One dashboard for every portal — only the department (from DepartmentStore) changes.
@Component({
  selector: 'app-portal-dashboard',
  standalone: true,
  imports: [CommonModule, ChartCardComponent, PortalBackgroundComponent, DepartmentHeroComponent, DailyWordPanelComponent, DashboardStatsComponent, QuickActionsComponent, AttendanceOverviewComponent, MemberStatusComponent, CellgroupAttendanceTableComponent, RecentVisitorsComponent],
  template: `
    <div *ngIf="store.loading()" class="text-center py-20 text-brand-muted">Loading portal…</div>

    <div *ngIf="!store.loading() && store.department() as dept" class="relative isolate -m-3 sm:-m-6 p-3 sm:p-6 min-h-full">
      <!-- background chosen for "Dashboard only" -->
      <app-portal-background *ngIf="themeSvc.theme() as t" [hidden]="t.background.scope !== 'dashboard' || t.background.type === 'default'" [theme]="t"></app-portal-background>

      <div class="relative z-10 space-y-6">
        <app-department-hero *ngIf="themeSvc.theme() as t" [theme]="t" [slug]="dept.slug"></app-department-hero>

        <!-- welcome -->
        <div class="flex items-end justify-between flex-wrap gap-2">
          <div>
            <h1 class="text-xl sm:text-2xl font-bold text-white">Welcome back, {{ auth.user()?.firstName }}! <span aria-hidden="true">👋</span></h1>
            <p class="text-sm text-brand-muted mt-0.5">Here's what's happening in {{ dept.name }} today.</p>
          </div>
          <p class="text-sm text-brand-text/90 flex items-center gap-2"><span aria-hidden="true">📅</span>{{ today | date: 'EEEE, MMMM d, y' }}<span *ngIf="service" class="text-gold-light">· {{ service.name }}</span></p>
        </div>

        <app-dashboard-stats [slug]="dept.slug" [stats]="stats" [visitorsToday]="visitorsToday" [cellgroups]="cellgroupCount" [loading]="loading"></app-dashboard-stats>
        <app-quick-actions [slug]="dept.slug" [canManageMembers]="canManage" [canAddCellgroup]="isSystemAdmin"></app-quick-actions>

        <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          <app-attendance-overview [departmentId]="dept._id"></app-attendance-overview>
          <app-member-status [slug]="dept.slug" [data]="stats" [loading]="loading"></app-member-status>
          <div class="md:col-span-2 xl:col-span-1 h-full"><app-daily-word-panel></app-daily-word-panel></div>
        </div>

        <div class="grid xl:grid-cols-5 gap-4">
          <div class="xl:col-span-3 h-full"><app-cellgroup-attendance-table [slug]="dept.slug" [loading]="loading" [hasService]="!!service" [data]="{ rows: breakdown, cellgroups: cellgroups }"></app-cellgroup-attendance-table></div>
          <div class="xl:col-span-2 h-full"><app-recent-visitors [slug]="dept.slug" [visitors]="recentVisitors" [loading]="loading"></app-recent-visitors></div>
        </div>

        <!-- Everything every user did: visible to system administrators only (the API enforces it too) -->
        <app-chart-card *ngIf="isSystemAdmin" title="Recent Activity">
          <p *ngIf="!activity.length" class="text-brand-muted text-sm">Nothing yet today.</p>
          <ul class="divide-y divide-brand-border">
            <li *ngFor="let a of activity" class="py-2.5 flex items-center justify-between gap-3 text-sm">
              <span class="min-w-0"><span class="text-white font-medium">{{ a.userName }}</span>
                <span class="text-brand-muted"> {{ describe(a) }}</span><span *ngIf="a.details" class="text-brand-muted"> — {{ a.details }}</span></span>
              <span class="text-xs text-brand-muted whitespace-nowrap">{{ a.createdAt | date: 'shortTime' }}</span>
            </li>
          </ul>
        </app-chart-card>
      </div>
    </div>
  `
})
export class PortalDashboardComponent implements OnInit {
  store = inject(DepartmentStore);
  themeSvc = inject(DepartmentThemeService);
  private injector = inject(Injector);
  auth = inject(AuthService);
  private members = inject(MemberService);
  private cellgroupApi = inject(CellgroupService);
  private visitorApi = inject(VisitorService);
  private serviceApi = inject(ServiceService);
  private activityApi = inject(ActivityService);
  private attendanceApi = inject(MemberAttendanceService);
  private perms = inject(PermissionsService);

  isSystemAdmin = this.perms.isSystemAdmin(this.auth.user());
  canManage = this.perms.canManage(this.auth.user());
  describe = describeActivity;
  today = new Date();

  loading = true;
  service: any = null;
  stats: MemberStats | null = null;
  cellgroups: CellgroupRecord[] = [];
  cellgroupCount: number | null = null;
  visitorsToday: number | null = null;
  recentVisitors: any[] = [];
  breakdown: CellgroupBreakdownRow[] = [];
  activity: any[] = [];

  ngOnInit(): void {
    // Reload whenever the department finishes loading or the user switches department.
    runInInjectionContext(this.injector, () => {
      effect(() => { const dept = this.store.department(); if (dept) this.loadAll(dept._id); }, { allowSignalWrites: true });
    });
  }

  private loadAll(departmentId: string): void {
    this.loading = true;
    const date = todayStr();
    this.serviceApi.today().pipe(catchError(() => of(null))).subscribe((svc) => {
      this.service = svc;
      forkJoin({
        stats: this.members.stats({ department: departmentId }).pipe(catchError(() => of(null))),
        cellgroups: this.cellgroupApi.list({ department: departmentId }).pipe(catchError(() => of(null as CellgroupRecord[] | null))),
        todays: this.visitorApi.list({ department: departmentId, date }).pipe(catchError(() => of(null as any[] | null))),
        recent: this.visitorApi.list({ department: departmentId, limit: '5' }).pipe(catchError(() => of([] as any[]))),
        activity: this.isSystemAdmin ? this.activityApi.recent({ limit: '8' }).pipe(catchError(() => of([]))) : of([]),
        breakdown: svc ? this.attendanceApi.byCellgroup({ department: departmentId, service: svc._id, date }).pipe(catchError(() => of([] as CellgroupBreakdownRow[]))) : of([] as CellgroupBreakdownRow[])
      }).subscribe((r) => {
        this.stats = r.stats;
        this.cellgroups = r.cellgroups || [];
        this.cellgroupCount = r.cellgroups ? r.cellgroups.length : null;
        this.visitorsToday = r.todays ? r.todays.length : null;
        this.recentVisitors = r.recent;
        this.activity = r.activity;
        this.breakdown = r.breakdown;
        this.loading = false;
      });
    });
  }
}
