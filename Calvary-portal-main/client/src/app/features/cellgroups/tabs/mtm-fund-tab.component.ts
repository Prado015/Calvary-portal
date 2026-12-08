import { Component, computed, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { FundRecord } from '../../../core/services/cellgroup-report.service';
import { MONTHS_LONG, MONTHS_SHORT, money } from '../../../core/utils/cellgroup-stats';
import { downloadCsv, toCsv } from '../../../core/utils/csv';
import { StatisticCardComponent } from '../../../shared/components/cards/statistic-card.component';
import { YearCompareChartComponent, CompareRow } from '../../../shared/components/charts/year-compare-chart.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface Row { month: number; name: string; cur: FundRecord | null; prev: FundRecord | null; future: boolean; }

@Component({
  selector: 'app-mtm-fund-tab',
  host: { class: 'block min-w-0' },
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, StatisticCardComponent, YearCompareChartComponent, IconComponent],
  template: `
    <ng-container *ngIf="store.canSeeFinance(); else locked">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div><h2 class="text-white font-semibold text-lg">MTM Fund — {{ store.year() }}</h2><p class="text-xs text-brand-muted">A month without a record is shown as “Not recorded”, not as ₱0.</p></div>
        <div class="flex flex-wrap items-center gap-2">
          <label class="sr-only" for="mtm-y">Year</label>
          <select id="mtm-y" [ngModel]="store.year()" (ngModelChange)="store.setYear(+$event)" class="inp"><option *ngFor="let y of store.yearOptions" [ngValue]="y">{{ y }}</option></select>
          <button type="button" (click)="exportCsv()" class="btn-ghost"><app-icon name="download" [size]="15"></app-icon>Export Report</button>
          <button *ngIf="store.canEdit()" type="button" (click)="store.openFund()" class="btn-gold"><app-icon name="plus" [size]="15"></app-icon>Record MTM Fund</button>
        </div>
      </div>

      <section class="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4" aria-label="MTM Fund summary">
        <app-statistic-card icon="coins" iconBg="bg-gold/70" [label]="'Total ' + store.year()" [value]="fmt(totals().cur)" [sublabel]="growth()"></app-statistic-card>
        <app-statistic-card icon="coins" iconBg="bg-slate-600/80" [label]="'Total ' + (store.year() - 1)" [value]="prevRecorded() ? fmt(totals().prev) : '—'" [sublabel]="prevRecorded() ? '' : 'No records'"></app-statistic-card>
        <app-statistic-card icon="check" iconBg="bg-brand-green/70" label="Months recorded" [value]="recorded()"></app-statistic-card>
        <app-statistic-card icon="clock" iconBg="bg-brand-error/60" label="Months not recorded" [value]="missing()" sublabel="up to this month"></app-statistic-card>
        <app-statistic-card icon="bar-chart-3" iconBg="bg-cyan-600/70" label="Average per recorded month" [value]="recorded() ? fmt(totals().cur / recorded()) : '—'"></app-statistic-card>
      </section>

      <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5 mb-4">
        <h3 class="text-white text-sm font-semibold mb-3">{{ store.year() }} compared with {{ store.year() - 1 }}</h3>
        <app-year-compare-chart [currentLabel]="'' + store.year()" [previousLabel]="'' + (store.year() - 1)" [data]="chart()"></app-year-compare-chart>
      </section>

      <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5">
        <h3 class="text-white text-sm font-semibold mb-3">Monthly contributions</h3>
        <div class="overflow-x-auto -mx-4 sm:mx-0">
          <table class="w-full text-sm min-w-[820px]">
            <thead><tr class="text-brand-muted text-xs uppercase tracking-wide text-left">
              <th class="px-3 pb-2 font-medium">Month</th><th class="px-3 pb-2 font-medium">MTM Fund</th><th class="px-3 pb-2 font-medium">Date submitted</th><th class="px-3 pb-2 font-medium">Status</th>
              <th class="px-3 pb-2 font-medium">Remarks</th><th class="px-3 pb-2 font-medium">{{ store.year() - 1 }}</th><th class="px-3 pb-2 font-medium">Change</th><th class="px-3 pb-2"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              <tr *ngFor="let r of rows()" class="border-t border-brand-border">
                <td class="px-3 py-2.5">{{ r.name }}</td>
                <td class="px-3 py-2.5 text-white">{{ r.cur ? fmt(r.cur.amount) : '—' }}</td>
                <td class="px-3 py-2.5">{{ r.cur?.dateSubmitted ? (r.cur!.dateSubmitted | date:'MMM d, y') : '—' }}</td>
                <td class="px-3 py-2.5"><span class="text-[11px] px-2 py-0.5 rounded-full" [ngClass]="statusClass(r)">{{ status(r) }}</span></td>
                <td class="px-3 py-2.5 text-brand-muted">{{ r.cur?.remarks || '—' }}</td>
                <td class="px-3 py-2.5 text-brand-muted">{{ r.prev ? fmt(r.prev.amount) : '—' }}</td>
                <td class="px-3 py-2.5 text-brand-muted">{{ change(r) }}</td>
                <td class="px-3 py-2.5 text-right"><button *ngIf="store.canEdit()" type="button" class="act" (click)="store.openFund(r.month)" [attr.aria-label]="'Edit ' + r.name"><app-icon name="pencil" [size]="15"></app-icon></button></td>
              </tr>
              <tr class="border-t-2 border-brand-border font-semibold"><td class="px-3 py-3">TOTAL</td><td class="px-3 py-3 text-gold-light">{{ fmt(totals().cur) }}</td><td></td><td></td><td></td><td class="px-3 py-3 text-brand-muted">{{ prevRecorded() ? fmt(totals().prev) : '—' }}</td><td class="px-3 py-3 text-brand-muted">{{ growth() || '—' }}</td><td></td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </ng-container>
    <ng-template #locked><p class="text-sm text-brand-muted text-center py-16">Financial records are only visible to cellgroup leaders and portal managers.</p></ng-template>
  `,
  styles: [`
    .inp { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); border-radius:.6rem; min-height:40px; padding:0 .75rem; font-size:.85rem; color:#e0e8f5; outline:none; } .inp:focus { border-color:rgba(232,184,75,.6); }
    .btn-ghost,.btn-gold { display:inline-flex; align-items:center; gap:.4rem; min-height:40px; padding:0 .9rem; border-radius:.6rem; font-size:.8rem; font-weight:600; }
    .btn-ghost { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); color:#e0e8f5; } .btn-gold { color:#0d1525; background:linear-gradient(135deg,#e8b84b,#c9922a); }
    .btn-ghost:focus-visible,.btn-gold:focus-visible,.act:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }
    .act { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:.5rem; color:#6b7f99; } .act:hover { color:#e8b84b; background:#0d1a2e; }
  `]
})
export class MtmFundTabComponent {
  store = inject(CellgroupWorkspaceStore);
  fmt = money;

  private now = new Date();
  /** Months that have already begun in the selected year (all 12 for past years, none for future years). */
  private elapsed = computed(() => { const y = this.store.year(), cy = this.now.getFullYear(); return y < cy ? 12 : y === cy ? this.now.getMonth() + 1 : 0; });

  rows = computed<Row[]>(() => {
    const funds = this.store.funds(), y = this.store.year();
    const find = (yy: number, m: number) => funds.find((f) => f.year === yy && f.month === m) || null;
    return MONTHS_LONG.map((name, i) => ({ month: i + 1, name, cur: find(y, i + 1), prev: find(y - 1, i + 1), future: i + 1 > this.elapsed() }));
  });
  totals = computed(() => ({ cur: this.rows().reduce((a, r) => a + (r.cur?.amount || 0), 0), prev: this.rows().reduce((a, r) => a + (r.prev?.amount || 0), 0) }));
  recorded = computed(() => this.rows().filter((r) => r.cur).length);
  prevRecorded = computed(() => this.rows().some((r) => r.prev));
  missing = computed(() => this.rows().filter((r) => !r.cur && !r.future).length);

  /** Percentage growth only makes sense against a previous total above zero. */
  growth = computed(() => {
    const { cur, prev } = this.totals();
    if (!this.prevRecorded() || prev <= 0 || !this.recorded()) return '';
    const p = Math.round(((cur - prev) / prev) * 100);
    return `${p >= 0 ? '+' : ''}${p}% vs ${this.store.year() - 1}`;
  });
  chart = computed<CompareRow[]>(() => this.rows().map((r) => ({ label: MONTHS_SHORT[r.month - 1], current: r.cur ? r.cur.amount : null, previous: r.prev ? r.prev.amount : null })));

  status(r: Row): string { return r.cur ? (r.cur.dateSubmitted ? 'Submitted' : 'Recorded') : r.future ? 'Upcoming' : 'Not recorded'; }
  statusClass(r: Row): string { return r.cur ? (r.cur.dateSubmitted ? 'bg-brand-green/15 text-brand-green' : 'bg-blue-500/15 text-blue-300') : r.future ? 'bg-brand-muted/20 text-brand-muted' : 'bg-gold/15 text-gold-light'; }
  change(r: Row): string {
    if (!r.cur || !r.prev || r.prev.amount <= 0) return '—';
    const p = Math.round(((r.cur.amount - r.prev.amount) / r.prev.amount) * 100);
    return `${p >= 0 ? '+' : ''}${p}%`;
  }

  exportCsv(): void {
    const r = this.store.report(); if (!r) return;
    const y = this.store.year();
    const csv = toCsv([`MTM FUND ${y}`, r.cellgroup.name], []) + '\r\n\r\n' + toCsv(['Month', 'MTM Fund', 'Date submitted', 'Status', 'Remarks', `${y - 1} MTM Fund`], [
      ...this.rows().map((x) => [x.name, x.cur?.amount ?? '', x.cur?.dateSubmitted || '', this.status(x), x.cur?.remarks || '', x.prev?.amount ?? '']),
      ['TOTAL', this.totals().cur, '', '', '', this.prevRecorded() ? this.totals().prev : '']
    ]);
    downloadCsv(`mtm-fund-${r.cellgroup.name.replace(/[^a-z0-9]+/gi, '-')}-${y}.csv`, csv);
  }
}
