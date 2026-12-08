import { Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface CompareRow { label: string; current: number | null; previous: number | null; }

// Grouped bars: this year vs last year, per month. A month with no record shows a small dash instead of a bar,
// so "not recorded" is never mistaken for a confirmed zero.
@Component({
  selector: 'app-year-compare-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" class="w-full h-auto" role="img" [attr.aria-label]="'MTM Fund by month, ' + currentLabel + ' compared with ' + previousLabel">
      <g *ngFor="let t of ticks()">
        <line [attr.x1]="L" [attr.x2]="W - R" [attr.y1]="y(t)" [attr.y2]="y(t)" stroke="rgba(255,255,255,.08)" />
        <text [attr.x]="L - 6" [attr.y]="y(t) + 4" text-anchor="end" font-size="10" fill="#94a3b8">{{ short(t) }}</text>
      </g>
      <g *ngFor="let r of rows; let i = index">
        <text [attr.x]="cx(i)" [attr.y]="H - 8" text-anchor="middle" font-size="11" fill="#94a3b8">{{ r.label }}</text>
        <ng-container *ngIf="r.previous !== null; else noPrev"><rect [attr.x]="cx(i) - bw - 1" [attr.y]="y(r.previous!)" [attr.width]="bw" [attr.height]="y(0) - y(r.previous!)" rx="2" fill="#475569"><title>{{ previousLabel }} {{ r.label }}: {{ r.previous }}</title></rect></ng-container>
        <ng-template #noPrev><line [attr.x1]="cx(i) - bw - 1" [attr.x2]="cx(i) - 1" [attr.y1]="y(0) - 2" [attr.y2]="y(0) - 2" stroke="#64748b" stroke-dasharray="2 2"/></ng-template>
        <ng-container *ngIf="r.current !== null; else noCur"><rect [attr.x]="cx(i) + 1" [attr.y]="y(r.current!)" [attr.width]="bw" [attr.height]="y(0) - y(r.current!)" rx="2" fill="#e8b84b"><title>{{ currentLabel }} {{ r.label }}: {{ r.current }}</title></rect></ng-container>
        <ng-template #noCur><line [attr.x1]="cx(i) + 1" [attr.x2]="cx(i) + 1 + bw" [attr.y1]="y(0) - 2" [attr.y2]="y(0) - 2" stroke="#64748b" stroke-dasharray="2 2"/></ng-template>
      </g>
    </svg>
    <div class="flex flex-wrap items-center gap-4 text-[11px] text-brand-muted mt-1">
      <span class="flex items-center gap-1.5"><i class="inline-block w-3 h-3 rounded-sm bg-gold-light"></i>{{ currentLabel }}</span>
      <span class="flex items-center gap-1.5"><i class="inline-block w-3 h-3 rounded-sm bg-slate-600"></i>{{ previousLabel }}</span>
      <span class="flex items-center gap-1.5"><i class="inline-block w-3 border-t border-dashed border-slate-500"></i>Not recorded</span>
    </div>
  `
})
export class YearCompareChartComponent {
  @Input() currentLabel = '';
  @Input() previousLabel = '';
  @Input() set data(v: CompareRow[]) { this.rows = v || []; this.sig.set(this.rows); }
  rows: CompareRow[] = [];
  private sig = signal<CompareRow[]>([]);

  readonly W = 640; readonly H = 220; readonly L = 44; readonly R = 8; readonly T = 12; readonly B = 26; readonly bw = 11;
  yMax = computed(() => {
    const max = Math.max(0, ...this.sig().flatMap((r) => [r.current ?? 0, r.previous ?? 0]));
    if (max <= 0) return 100;
    const mag = Math.pow(10, Math.floor(Math.log10(max)));
    return Math.ceil(max / mag) * mag;
  });
  ticks = computed(() => { const m = this.yMax(); return [0, 1, 2, 3, 4].map((i) => (m / 4) * i); });
  cx = (i: number): number => this.L + ((this.W - this.L - this.R) / 12) * (i + 0.5);
  y = (v: number): number => this.H - this.B - ((this.H - this.T - this.B) * v) / this.yMax();
  short = (n: number): string => (n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(Math.round(n)));
}
