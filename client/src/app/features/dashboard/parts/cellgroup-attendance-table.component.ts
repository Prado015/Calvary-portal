import { Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CellgroupBreakdownRow } from '../../../core/services/member-attendance.service';
import { CellgroupRecord } from '../../../core/services/cellgroup.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

type SortKey = 'name' | 'present' | 'total' | 'rate';

// Today's attendance per cellgroup, from the existing attendance records.
@Component({
  selector: 'app-cellgroup-attendance-table',
  host: { class: 'block h-full' },
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <section class="h-full rounded-2xl border border-brand-border bg-navy-card/90 p-4 sm:p-5" aria-labelledby="cat-h">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 id="cat-h" class="flex items-center gap-2 text-white font-semibold"><app-icon name="users-round" [size]="19" extraClass="text-gold-light"></app-icon>Today's Attendance by Cellgroup</h3>
        <div *ngIf="allRows().length > 4" class="relative">
          <app-icon name="search" [size]="14" extraClass="absolute left-2.5 top-1/2 -translate-y-1/2 text-brand-muted"></app-icon>
          <label class="sr-only" for="cat-q">Search cellgroups</label>
          <input id="cat-q" type="search" [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="Search…" class="bg-navy-input border border-brand-border rounded-lg text-xs min-h-[36px] pl-8 pr-2 w-36 text-brand-text outline-none focus:border-gold/60" />
        </div>
      </div>

      <div *ngIf="loading" class="space-y-2" aria-busy="true"><div *ngFor="let i of [1,2,3]" class="h-10 rounded-lg bg-navy-input/60 animate-pulse"></div></div>
      <div *ngIf="!loading && !allRows().length" class="py-10 text-center">
        <p class="text-sm text-white">No cellgroup attendance yet</p>
        <p class="text-xs text-brand-muted mt-1">{{ hasService ? "Once members are checked in for today's service, each cellgroup appears here." : 'There is no service scheduled today, so there is nothing to compare yet.' }}</p>
      </div>
      <p *ngIf="!loading && allRows().length && !rows().length" class="text-sm text-brand-muted py-8 text-center">No cellgroup matches “{{ q() }}”.</p>

      <div *ngIf="!loading && rows().length" class="overflow-x-auto -mx-4 sm:mx-0">
        <table class="w-full text-sm min-w-[560px]">
          <thead><tr class="text-brand-muted text-xs text-left">
            <th *ngFor="let c of cols" scope="col" class="px-3 pb-2 font-medium" [attr.aria-sort]="sort() === c.key ? (asc() ? 'ascending' : 'descending') : null">
              <button *ngIf="c.key" type="button" (click)="sortBy(c.key!)" class="inline-flex items-center gap-1 hover:text-white">{{ c.label }}<span *ngIf="sort() === c.key" aria-hidden="true">{{ asc() ? '↑' : '↓' }}</span></button>
              <span *ngIf="!c.key">{{ c.label }}</span>
            </th><th class="px-3 pb-2"><span class="sr-only">Details</span></th></tr></thead>
          <tbody>
            <tr *ngFor="let r of rows()" class="border-t border-brand-border">
              <td class="px-3 py-2.5 text-white">{{ r.name }}</td>
              <td class="px-3 py-2.5 text-brand-muted">{{ r.leader || '—' }}</td>
              <td class="px-3 py-2.5 tabular-nums">{{ r.present }}</td>
              <td class="px-3 py-2.5 tabular-nums">{{ r.total }}</td>
              <td class="px-3 py-2.5 min-w-[140px]">
                <div class="flex items-center gap-2"><span class="w-10 tabular-nums text-white">{{ r.rate }}%</span>
                  <span class="flex-1 h-2 rounded-full bg-white/10 overflow-hidden" role="progressbar" [attr.aria-valuenow]="r.rate" aria-valuemin="0" aria-valuemax="100" [attr.aria-label]="r.name + ' attendance'"><span class="block h-full rounded-full" [style.width.%]="r.rate" [style.background]="r.rate >= 80 ? '#22c55e' : r.rate >= 50 ? '#f59e0b' : '#ff4d6d'"></span></span></div>
              </td>
              <td class="px-3 py-2.5 text-right"><a [routerLink]="['/portal', slug, 'cellgroups', r.id]" class="text-xs text-gold-light hover:underline whitespace-nowrap" [attr.aria-label]="'View details for ' + r.name">View details</a></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `
})
export class CellgroupAttendanceTableComponent {
  @Input() slug = '';
  @Input() loading = false;
  @Input() hasService = true;
  @Input() set data(v: { rows: CellgroupBreakdownRow[]; cellgroups: CellgroupRecord[] }) { this.src.set(v); }
  private src = signal<{ rows: CellgroupBreakdownRow[]; cellgroups: CellgroupRecord[] }>({ rows: [], cellgroups: [] });

  q = signal(''); sort = signal<SortKey>('name'); asc = signal(true);
  cols: { label: string; key?: SortKey }[] = [{ label: 'Cellgroup', key: 'name' }, { label: 'Leader' }, { label: 'Present', key: 'present' }, { label: 'Total', key: 'total' }, { label: 'Attendance', key: 'rate' }];

  allRows = computed(() => {
    const { rows, cellgroups } = this.src();
    return rows.map((r) => ({ id: r.cellgroup.id || (r.cellgroup as any)._id, name: r.cellgroup.name, leader: cellgroups.find((c) => c._id === (r.cellgroup.id || (r.cellgroup as any)._id))?.leaderName || '', present: r.present, total: r.total, rate: r.rate }));
  });
  rows = computed(() => {
    const q = this.q().trim().toLowerCase(); const k = this.sort(); const d = this.asc() ? 1 : -1;
    return this.allRows().filter((r) => !q || r.name.toLowerCase().includes(q) || r.leader.toLowerCase().includes(q))
      .sort((a, b) => ((a as any)[k] < (b as any)[k] ? -1 : (a as any)[k] > (b as any)[k] ? 1 : 0) * d);
  });
  sortBy(k: SortKey): void { if (this.sort() === k) this.asc.update((a) => !a); else { this.sort.set(k); this.asc.set(k === 'name'); } }
}
