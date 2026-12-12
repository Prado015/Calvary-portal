import { Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface TrendPoint { label: string; value: number | null; detail?: string; }

// Line + area chart drawn as inline SVG (the project has no chart library, and none was added).
// A point with value === null means "nothing was recorded" and is drawn as an empty tick with a break in the line.
// A recorded zero is a real point sitting on the baseline.
@Component({
  selector: 'app-attendance-trend-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative">
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" class="w-full h-auto select-none" role="img" [attr.aria-label]="ariaLabel">
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color: rgb(var(--c-accent-light))" stop-opacity=".45"/><stop offset="1" style="stop-color: rgb(var(--c-accent-light))" stop-opacity=".02"/></linearGradient>
        </defs>
        <!-- grid + y axis -->
        <g *ngFor="let t of ticks()">
          <line [attr.x1]="L" [attr.x2]="W - R" [attr.y1]="y(t)" [attr.y2]="y(t)" stroke="rgba(255,255,255,.08)" />
          <text [attr.x]="L - 8" [attr.y]="y(t) + 4" text-anchor="end" font-size="12" fill="#94a3b8">{{ t }}{{ suffix }}</text>
        </g>
        <!-- area + line per unbroken run -->
        <ng-container *ngFor="let seg of segments()">
          <path *ngIf="seg.length > 1" [attr.d]="area(seg)" fill="url(#trendFill)" />
          <path [attr.d]="line(seg)" fill="none" style="stroke: rgb(var(--c-accent-light))" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
        </ng-container>
        <!-- x labels + points -->
        <g *ngFor="let p of points; let i = index">
          <text *ngIf="showLabel(i)" [attr.x]="x(i)" [attr.y]="H - 8" text-anchor="middle" font-size="12" fill="#94a3b8">{{ p.label }}</text>
          <ng-container *ngIf="p.value !== null; else missing">
            <circle [attr.cx]="x(i)" [attr.cy]="y(p.value!)" r="4.5" style="fill: rgb(var(--c-accent-light)); stroke: rgb(var(--c-surface))" stroke-width="2"
                    tabindex="0" (mouseenter)="hover.set(i)" (mouseleave)="hover.set(null)" (focus)="hover.set(i)" (blur)="hover.set(null)">
              <title>{{ p.label }}: {{ p.value }}{{ suffix }}{{ p.detail ? ' — ' + p.detail : '' }}</title>
            </circle>
          </ng-container>
          <ng-template #missing>
            <circle [attr.cx]="x(i)" [attr.cy]="y(0)" r="3" fill="none" stroke="#64748b" stroke-width="1.5" stroke-dasharray="2 2"><title>{{ p.label }}: no records</title></circle>
          </ng-template>
        </g>
        <!-- value badge: hovered point, otherwise the latest recorded one -->
        <g *ngIf="badge() as b" [attr.transform]="'translate(' + b.x + ',' + (b.y - 14) + ')'" pointer-events="none">
          <rect [attr.x]="-(b.label.length * 3.6 + 9)" y="-17" [attr.width]="b.label.length * 7.2 + 18" height="20" rx="5" style="fill: rgb(var(--c-accent-light))" />
          <text x="0" y="-3" text-anchor="middle" font-size="12" font-weight="700" fill="#071321">{{ b.label }}</text>
        </g>
      </svg>
      <p *ngIf="!hasData()" class="absolute inset-0 flex items-center justify-center text-sm text-brand-muted pointer-events-none">No attendance recorded for this period yet.</p>
      <ul class="sr-only"><li *ngFor="let p of points">{{ p.label }}: {{ p.value === null ? 'no records' : p.value + suffix }}</li></ul>
    </div>
  `
})
export class AttendanceTrendChartComponent {
  @Input() set data(v: TrendPoint[]) { this.points = v || []; this.pts.set(this.points); }
  points: TrendPoint[] = [];
  private pts = signal<TrendPoint[]>([]);
  @Input() suffix = '';
  /** e.g. 100 for percentages; otherwise the axis fits the data. */
  @Input() set fixedMax(v: number | null) { this.fixed.set(v); }
  private fixed = signal<number | null>(null);
  hover = signal<number | null>(null);

  readonly W = 480; readonly H = 250; readonly L = 36; readonly R = 12; readonly T = 26; readonly B = 28;

  yMax = computed(() => {
    if (this.fixed()) return this.fixed()!;
    const max = Math.max(0, ...this.pts().map((p) => p.value ?? 0));
    if (max <= 5) return 5;
    const step = max <= 20 ? 5 : max <= 50 ? 10 : max <= 200 ? 25 : 100;
    return Math.ceil(max / step) * step;
  });
  ticks = computed(() => { const m = this.yMax(); const n = 4; return Array.from({ length: n + 1 }, (_, i) => Math.round((m / n) * i * 10) / 10); });
  hasData = computed(() => this.pts().some((p) => p.value !== null));

  x = (i: number): number => {
    const n = this.pts().length;
    return n <= 1 ? (this.L + this.W - this.R) / 2 : this.L + ((this.W - this.L - this.R) * i) / (n - 1);
  };
  y = (v: number): number => this.H - this.B - ((this.H - this.T - this.B) * v) / this.yMax();

  segments = computed(() => {
    const out: { i: number; v: number }[][] = [];
    let cur: { i: number; v: number }[] = [];
    this.pts().forEach((p, i) => {
      if (p.value === null) { if (cur.length) out.push(cur); cur = []; } else cur.push({ i, v: p.value });
    });
    if (cur.length) out.push(cur);
    return out;
  });
  line = (seg: { i: number; v: number }[]): string => seg.map((s, k) => `${k ? 'L' : 'M'}${this.x(s.i)},${this.y(s.v)}`).join(' ');
  area = (seg: { i: number; v: number }[]): string =>
    `${this.line(seg)} L${this.x(seg[seg.length - 1].i)},${this.y(0)} L${this.x(seg[0].i)},${this.y(0)} Z`;

  showLabel = (i: number): boolean => { const n = this.pts().length; return n <= 12 || i % Math.ceil(n / 12) === 0 || i === n - 1; };

  badge = computed(() => {
    const pts = this.pts();
    let i = this.hover();
    if (i === null) { for (let k = pts.length - 1; k >= 0; k--) if (pts[k].value !== null) { i = k; break; } }
    if (i === null || pts[i]?.value == null) return null;
    const v = pts[i].value as number; const label = `${v}${this.suffix}`;
    return { x: Math.min(Math.max(this.x(i), this.L + 22), this.W - this.R - 22), y: this.y(v), v, label };
  });

  get ariaLabel(): string {
    const have = this.points.filter((p) => p.value !== null);
    return have.length ? `Attendance chart with ${have.length} recorded points; latest ${have[have.length - 1].value}.` : 'Attendance chart with no recorded data.';
  }
}
