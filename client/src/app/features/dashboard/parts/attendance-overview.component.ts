import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MemberAttendanceService } from '../../../core/services/member-attendance.service';
import { localIso } from '../../../core/utils/dates';
import { AttendanceTrendChartComponent, TrendPoint } from '../../../shared/components/charts/attendance-trend-chart.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

type Range = 'services' | 'week' | 'month' | 'lastmonth' | 'custom';
const monthRange = (offset: number) => {
  const n = new Date(); const first = new Date(n.getFullYear(), n.getMonth() + offset, 1); const last = new Date(n.getFullYear(), n.getMonth() + offset + 1, 0);
  return { from: localIso(first), to: localIso(offset === 0 ? n : last) };
};

// Attendance as a share of the roster, from the existing attendance records only. No records = an honest empty state.
@Component({
  selector: 'app-attendance-overview',
  host: { class: 'block h-full' },
  standalone: true,
  imports: [CommonModule, FormsModule, AttendanceTrendChartComponent, IconComponent],
  template: `
    <section class="h-full rounded-2xl border border-brand-border bg-navy-card/90 p-4 sm:p-5" aria-labelledby="ao-h">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 id="ao-h" class="flex items-center gap-2 text-white font-semibold"><app-icon name="bar-chart-3" [size]="19" extraClass="text-gold-light"></app-icon>Attendance Overview</h3>
        <label class="sr-only" for="ao-range">Date range</label>
        <select id="ao-range" [ngModel]="range()" (ngModelChange)="setRange($event)" class="bg-navy-input border border-brand-border rounded-lg text-xs min-h-[36px] px-2 text-brand-text">
          <option value="services">Last 5 services</option><option value="week">Last 7 days</option><option value="month">This month</option><option value="lastmonth">Last month</option><option value="custom">Custom range…</option>
        </select>
      </div>
      <div *ngIf="range() === 'custom'" class="flex flex-wrap items-end gap-2 mb-3">
        <label class="text-[11px] text-brand-muted">From<input type="date" [ngModel]="from()" (ngModelChange)="from.set($event)" (change)="fetch()" class="block mt-0.5 bg-navy-input border border-brand-border rounded-lg text-xs min-h-[36px] px-2 text-brand-text" /></label>
        <label class="text-[11px] text-brand-muted">To<input type="date" [ngModel]="to()" (ngModelChange)="to.set($event)" (change)="fetch()" class="block mt-0.5 bg-navy-input border border-brand-border rounded-lg text-xs min-h-[36px] px-2 text-brand-text" /></label>
      </div>

      <div *ngIf="loading()" class="h-[200px] rounded-xl bg-navy-input/60 animate-pulse" aria-busy="true"></div>
      <p *ngIf="!loading() && error()" class="text-sm text-brand-error py-10 text-center" role="alert">Attendance could not be loaded.</p>
      <ng-container *ngIf="!loading() && !error()">
        <div *ngIf="!points().length" class="py-12 text-center">
          <app-icon name="clipboard-check" [size]="28" extraClass="mx-auto text-brand-muted"></app-icon>
          <p class="text-sm text-white mt-2">No attendance recorded for this period</p>
          <p class="text-xs text-brand-muted mt-1">Check members in on the Attendance page and the chart will fill in.</p>
        </div>
        <ng-container *ngIf="points().length">
          <app-attendance-trend-chart [data]="points()" [fixedMax]="100" suffix="%"></app-attendance-trend-chart>
          <p class="text-[11px] text-brand-muted mt-1">Share of the roster present on each date (present or late ÷ members).</p>
        </ng-container>
      </ng-container>
    </section>
  `
})
export class AttendanceOverviewComponent implements OnChanges {
  @Input() departmentId = '';
  private api = inject(MemberAttendanceService);

  range = signal<Range>('services');
  from = signal(''); to = signal('');
  loading = signal(true); error = signal(false);
  points = signal<TrendPoint[]>([]);

  ngOnChanges(c: SimpleChanges): void { if (c['departmentId'] && this.departmentId) this.fetch(); }

  setRange(r: Range): void { this.range.set(r); if (r !== 'custom') this.fetch(); }

  fetch(): void {
    if (!this.departmentId) return;
    const params: Record<string, string> = { department: this.departmentId };
    const r = this.range();
    if (r === 'services') params['weeks'] = '5';
    else if (r === 'week') { const d = new Date(); d.setDate(d.getDate() - 6); params['from'] = localIso(d); params['to'] = localIso(); }
    else if (r === 'month') Object.assign(params, monthRange(0));
    else if (r === 'lastmonth') Object.assign(params, monthRange(-1));
    else { if (!this.from() || !this.to()) return; params['from'] = this.from(); params['to'] = this.to(); }

    this.loading.set(true); this.error.set(false);
    this.api.overview(params).subscribe({
      next: (rows) => {
        this.points.set(rows.map((p) => ({ label: new Date(p.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), value: p.rate, detail: `${p.present} present` })));
        this.loading.set(false);
      },
      error: () => { this.error.set(true); this.loading.set(false); }
    });
  }
}
