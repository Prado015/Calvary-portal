import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { StatisticCardComponent } from '../../../shared/components/cards/statistic-card.component';
import { AttendanceTrendChartComponent, TrendPoint } from '../../../shared/components/charts/attendance-trend-chart.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { initials, isHeld, money, statusOf } from '../../../core/utils/cellgroup-stats';

@Component({
  selector: 'app-overview-tab',
  host: { class: 'block min-w-0' },
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, RouterLink, StatisticCardComponent, AttendanceTrendChartComponent, IconComponent],
  template: `
    <ng-container *ngIf="store.report() as r">
      <!-- Summary statistics (all from the saved records) -->
      <section class="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3 mb-4" aria-label="Summary statistics">
        <app-statistic-card icon="users" iconBg="bg-purple-500/70" label="Total Members" [value]="r.summary.roster" [sublabel]="otherStatuses()"></app-statistic-card>
        <app-statistic-card icon="user-check" iconBg="bg-brand-green/70" label="Active Members" [value]="r.summary.active"></app-statistic-card>
        <app-statistic-card icon="user-x" iconBg="bg-brand-error/70" label="Inactive Members" [value]="r.summary.inactive"></app-statistic-card>
        <app-statistic-card icon="calendar" iconBg="bg-blue-500/70" label="Total Activities" [value]="r.summary.meetings" [sublabel]="r.summary.scheduled ? r.summary.scheduled + ' upcoming' : 'in ' + store.year()"></app-statistic-card>
        <app-statistic-card icon="bar-chart-3" iconBg="bg-cyan-600/70" label="Average Attendance" [value]="r.summary.meetings ? r.summary.avgAttendance : '—'"></app-statistic-card>
        <app-statistic-card *ngIf="store.canSeeFinance()" icon="coins" iconBg="bg-gold/70" [label]="'MTM Fund (' + store.year() + ')'" [value]="fundValue()" [sublabel]="r.summary.fundMonthsRecorded + ' of 12 months recorded'"></app-statistic-card>
      </section>

      <div class="grid xl:grid-cols-5 gap-4 mb-4">
        <!-- Attendance trend -->
        <section class="xl:col-span-3 bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5" aria-labelledby="trend-h">
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <h2 id="trend-h" class="text-white font-semibold flex items-center gap-2"><app-icon name="bar-chart-3" [size]="18" extraClass="text-gold-light"></app-icon>Attendance Trend ({{ store.year() }})</h2>
              <p class="text-xs text-brand-muted">{{ mode() === 'monthly' ? 'Average attendance per month' : 'Attendance per activity' }}</p>
            </div>
            <div class="flex items-center gap-2">
              <div class="inline-flex rounded-lg border border-brand-border overflow-hidden text-xs" role="group" aria-label="Chart view">
                <button type="button" (click)="mode.set('monthly')" [attr.aria-pressed]="mode() === 'monthly'" class="px-3 min-h-[36px]" [ngClass]="mode() === 'monthly' ? 'bg-gold/20 text-gold-light font-semibold' : 'text-brand-muted'">Monthly</button>
                <button type="button" (click)="mode.set('activity')" [attr.aria-pressed]="mode() === 'activity'" class="px-3 min-h-[36px] border-l border-brand-border" [ngClass]="mode() === 'activity' ? 'bg-gold/20 text-gold-light font-semibold' : 'text-brand-muted'">Per activity</button>
              </div>
              <label class="sr-only" for="ov-year">Year</label>
              <select id="ov-year" [ngModel]="store.year()" (ngModelChange)="store.setYear(+$event)" class="bg-navy-input border border-brand-border rounded-lg text-sm min-h-[36px] px-2 text-brand-text">
                <option *ngFor="let y of store.yearOptions" [ngValue]="y">{{ y }}</option>
              </select>
            </div>
          </div>
          <app-attendance-trend-chart [data]="trend()"></app-attendance-trend-chart>
          <dl class="grid grid-cols-3 gap-2 mt-3 text-center">
            <div class="bg-navy-input rounded-lg py-2"><dt class="text-[10px] uppercase text-brand-muted">Average</dt><dd class="text-white font-bold">{{ r.summary.meetings ? r.summary.avgAttendance : '—' }}</dd></div>
            <div class="bg-navy-input rounded-lg py-2"><dt class="text-[10px] uppercase text-brand-muted">Latest</dt><dd class="text-white font-bold">{{ r.summary.latestAttendance ? r.summary.latestAttendance.count : '—' }}
              <span *ngIf="r.summary.latestAttendance" class="block text-[10px] font-normal text-brand-muted">{{ r.summary.latestAttendance.date | date:'MMM d' }}</span></dd></div>
            <div class="bg-navy-input rounded-lg py-2"><dt class="text-[10px] uppercase text-brand-muted">Highest</dt><dd class="text-white font-bold">{{ highest() ?? '—' }}</dd></div>
          </dl>
          <p class="text-[11px] text-brand-muted mt-2">A dashed empty marker means nothing was recorded that period — it is not a zero.</p>
        </section>

        <!-- Recent activities -->
        <section class="xl:col-span-2 bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5" aria-labelledby="recent-h">
          <div class="flex items-center justify-between mb-3">
            <h2 id="recent-h" class="text-white font-semibold flex items-center gap-2"><app-icon name="calendar" [size]="18" extraClass="text-gold-light"></app-icon>Recent Activities</h2>
            <a [routerLink]="tab('activities')" queryParamsHandling="preserve" class="text-xs text-gold-light hover:underline flex items-center gap-0.5">View All<app-icon name="chevron-right" [size]="14"></app-icon></a>
          </div>
          <p *ngIf="!r.recentActivities.length" class="text-sm text-brand-muted py-8 text-center">No activities have been logged yet.</p>
          <ul class="divide-y divide-brand-border">
            <li *ngFor="let a of r.recentActivities" class="flex items-center gap-3 py-2.5">
              <div class="shrink-0 w-12 rounded-lg bg-navy-input border border-brand-border text-center py-1">
                <p class="text-[10px] font-semibold text-gold-light">{{ a.date | date:'MMM' | uppercase }}</p><p class="text-lg font-bold text-white leading-none">{{ a.date | date:'dd' }}</p>
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-white truncate">{{ a.title || a.type }}</p>
                <p class="text-xs text-brand-muted truncate flex items-center gap-2">
                  <span class="inline-flex items-center gap-1"><app-icon name="user" [size]="11"></app-icon>{{ a.attendeeCount }} attendees</span>
                  <span *ngIf="a.venue" class="inline-flex items-center gap-1 truncate"><app-icon name="map-pin" [size]="11"></app-icon>{{ a.venue }}</span>
                </p>
              </div>
              <span class="hidden sm:inline text-[11px] px-2 py-0.5 rounded-full" [ngClass]="badge(a)">{{ label(a) }}</span>
              <button type="button" (click)="store.showActivity(a)" class="text-xs text-gold-light hover:underline min-h-[36px] px-1" [attr.aria-label]="'View details of ' + (a.title || a.type) + ' on ' + a.date">View Details</button>
            </li>
          </ul>
        </section>
      </div>

      <div class="grid lg:grid-cols-3 gap-4">
        <!-- Leadership -->
        <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5" aria-labelledby="lead-h">
          <div class="flex items-center justify-between mb-3">
            <h2 id="lead-h" class="text-white font-semibold flex items-center gap-2"><app-icon name="users-round" [size]="18" extraClass="text-gold-light"></app-icon>Leadership</h2>
            <button *ngIf="store.canEdit()" type="button" (click)="store.openLeaders()" class="text-xs text-gold-light hover:underline flex items-center gap-1 min-h-[36px]"><app-icon name="pencil" [size]="12"></app-icon>Edit Leaders</button>
          </div>
          <p *ngIf="!r.leadership.length" class="text-sm text-brand-muted py-6 text-center">No leaders have been assigned yet.</p>
          <ul class="divide-y divide-brand-border">
            <li *ngFor="let l of r.leadership" class="flex items-center gap-3 py-2.5">
              <div class="w-10 h-10 rounded-full bg-gold-btn text-navy text-sm font-bold flex items-center justify-center overflow-hidden shrink-0">
                <img *ngIf="l.photoUrl" [src]="l.photoUrl" [alt]="l.name" class="w-full h-full object-cover" /><span *ngIf="!l.photoUrl">{{ ini(l.name) }}</span>
              </div>
              <div class="min-w-0">
                <p class="text-sm font-semibold text-white truncate">{{ l.name }}</p>
                <p class="text-xs text-brand-muted">{{ l.role }}</p>
                <p *ngIf="l.contact" class="text-xs text-brand-muted flex items-center gap-1 truncate"><app-icon name="phone" [size]="11"></app-icon>{{ l.contact }}</p>
                <p *ngIf="l.email" class="text-xs text-brand-muted flex items-center gap-1 truncate"><app-icon name="mail" [size]="11"></app-icon>{{ l.email }}</p>
              </div>
            </li>
          </ul>
        </section>

        <!-- Quick actions -->
        <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5" aria-labelledby="qa-h">
          <h2 id="qa-h" class="text-white font-semibold flex items-center gap-2 mb-3"><app-icon name="zap" [size]="18" extraClass="text-gold-light"></app-icon>Quick Actions</h2>
          <p *ngIf="!store.canEdit()" class="text-sm text-brand-muted py-6 text-center">Your account can view this cellgroup but not change it.</p>
          <div *ngIf="store.canEdit()" class="grid grid-cols-2 gap-2">
            <button type="button" (click)="store.openMember()" class="qa"><app-icon name="user-plus" [size]="22"></app-icon>Add Member</button>
            <button type="button" (click)="store.openActivity(null, 'attendance')" class="qa"><app-icon name="clipboard-check" [size]="22"></app-icon>Log Attendance</button>
            <button type="button" (click)="store.openActivity(null, 'activity')" class="qa"><app-icon name="calendar-plus" [size]="22"></app-icon>Create Activity</button>
            <button *ngIf="store.canSeeFinance()" type="button" (click)="store.openFund()" class="qa"><app-icon name="coins" [size]="22"></app-icon>Record MTM Fund</button>
          </div>
        </section>

        <!-- Upcoming -->
        <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5" aria-labelledby="up-h">
          <div class="flex items-center justify-between mb-3">
            <h2 id="up-h" class="text-white font-semibold flex items-center gap-2"><app-icon name="calendar-plus" [size]="18" extraClass="text-gold-light"></app-icon>Upcoming Activities</h2>
            <a [routerLink]="tab('activities')" [queryParams]="{ status: 'scheduled' }" queryParamsHandling="merge" class="text-xs text-gold-light hover:underline flex items-center gap-0.5">View Calendar<app-icon name="chevron-right" [size]="14"></app-icon></a>
          </div>
          <div *ngIf="!r.upcoming.length" class="text-center py-6">
            <p class="text-sm text-brand-muted">No upcoming activities are scheduled.</p>
            <button *ngIf="store.canEdit()" type="button" (click)="store.openActivity(null, 'activity')" class="mt-2 text-xs text-gold-light hover:underline min-h-[36px]">Schedule one</button>
          </div>
          <ul class="divide-y divide-brand-border">
            <li *ngFor="let a of r.upcoming.slice(0, 4)" class="flex items-center gap-3 py-2.5">
              <div class="shrink-0 w-12 rounded-lg bg-navy-input border border-brand-border text-center py-1">
                <p class="text-[10px] font-semibold text-gold-light">{{ a.date | date:'MMM' | uppercase }}</p><p class="text-lg font-bold text-white leading-none">{{ a.date | date:'dd' }}</p>
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-white truncate">{{ a.title || a.type }}</p>
                <p class="text-xs text-brand-muted truncate">{{ a.startTime || 'Time not set' }}<span *ngIf="a.venue"> · {{ a.venue }}</span></p>
              </div>
              <button type="button" (click)="store.showActivity(a)" class="text-xs text-gold-light hover:underline min-h-[36px] px-1">View Details</button>
            </li>
          </ul>
        </section>
      </div>
    </ng-container>
  `,
  styles: [`
    .qa { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:.4rem; min-height:84px; padding:.5rem; text-align:center; font-size:.75rem; font-weight:600; color:#e0e8f5;
          background:#0d1a2e; border:1px solid rgba(255,255,255,.1); border-radius:.75rem; transition:border-color .15s, transform .1s; }
    .qa app-icon { color:#e8b84b; } .qa:hover { border-color:rgba(232,184,75,.55); } .qa:active { transform:scale(.97); }
    .qa:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }
  `]
})
export class OverviewTabComponent {
  store = inject(CellgroupWorkspaceStore);
  mode = signal<'monthly' | 'activity'>('monthly');
  ini = initials;

  tab = (path: string) => ['/portal', this.store.slug(), 'cellgroups', this.store.cellgroupId(), path];

  fundValue = () => money(this.store.report()?.summary.fundTotal || 0);

  // Only statuses the roster really has — Sunday goers, Bible study and other-church members are never folded into Active/Inactive.
  otherStatuses = computed(() => {
    const s = this.store.report()?.summary;
    if (!s) return '';
    const bits = [s.sundayGoer && `${s.sundayGoer} Sunday goer`, s.bibleStudy && `${s.bibleStudy} Bible study`, s.otherChurch && `${s.otherChurch} other church`, s.needsFollowup && `${s.needsFollowup} follow-up`].filter(Boolean);
    return bits.join(' · ');
  });

  trend = computed<TrendPoint[]>(() => {
    if (this.mode() === 'monthly') return this.store.monthly().map((m) => ({ label: m.label, value: m.avg, detail: m.sessions ? `${m.sessions} activit${m.sessions === 1 ? 'y' : 'ies'}` : undefined }));
    return [...this.store.held()].sort((a, b) => (a.date < b.date ? -1 : 1)).map((a) => ({
      label: new Date(a.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), value: a.attendeeCount, detail: a.title || a.type
    }));
  });
  highest = computed(() => { const v = this.store.held().map((a) => a.attendeeCount); return v.length ? Math.max(...v) : null; });

  label(a: { status?: string }): string { const s = statusOf(a); return s === 'completed' ? 'Completed' : s === 'scheduled' ? 'Scheduled' : 'Cancelled'; }
  badge(a: { status?: string }): string {
    const s = statusOf(a);
    return s === 'completed' ? 'bg-brand-green/15 text-brand-green' : s === 'scheduled' ? 'bg-blue-500/15 text-blue-300' : 'bg-brand-muted/20 text-brand-muted';
  }
  isHeld = isHeld;
}
