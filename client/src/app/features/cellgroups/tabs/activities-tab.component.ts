import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { MONTHS_LONG, statusOf } from '../../../core/utils/cellgroup-stats';
import { StatisticCardComponent } from '../../../shared/components/cards/statistic-card.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-activities-tab',
  host: { class: 'block min-w-0' },
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, StatisticCardComponent, IconComponent],
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div><h2 class="text-white font-semibold text-lg">Activities — {{ store.year() }}</h2><p class="text-xs text-brand-muted">The cellgroup activity log and what is coming up.</p></div>
      <button *ngIf="store.canEdit()" type="button" (click)="store.openActivity(null, 'activity')" class="btn-gold"><app-icon name="plus" [size]="15"></app-icon>Add Activity</button>
    </div>

    <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" aria-label="Activity summary">
      <app-statistic-card icon="calendar" iconBg="bg-blue-500/70" label="Total activities" [value]="store.activities().length"></app-statistic-card>
      <app-statistic-card icon="check" iconBg="bg-brand-green/70" label="Completed" [value]="count('completed')"></app-statistic-card>
      <app-statistic-card icon="calendar-plus" iconBg="bg-purple-500/70" label="Upcoming" [value]="count('scheduled')"></app-statistic-card>
      <app-statistic-card icon="x" iconBg="bg-brand-muted/60" label="Cancelled" [value]="count('cancelled')"></app-statistic-card>
    </section>

    <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5">
      <div class="flex flex-wrap gap-3 mb-4 items-end">
        <div class="flex-1 min-w-[180px]"><label class="lbl" for="ac-q">Search</label><div class="relative"><app-icon name="search" [size]="15" extraClass="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted"></app-icon>
          <input id="ac-q" type="search" [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="Title, type, venue, remarks…" class="inp w-full !pl-9" /></div></div>
        <div><label class="lbl" for="ac-y">Year</label><select id="ac-y" [ngModel]="store.year()" (ngModelChange)="store.setYear(+$event)" class="inp"><option *ngFor="let y of store.yearOptions" [ngValue]="y">{{ y }}</option></select></div>
        <div><label class="lbl" for="ac-m">Month</label><select id="ac-m" [ngModel]="month()" (ngModelChange)="month.set(+$event)" class="inp"><option [ngValue]="0">All months</option><option *ngFor="let n of months; let i = index" [ngValue]="i + 1">{{ n }}</option></select></div>
        <div><label class="lbl" for="ac-s">Status</label><select id="ac-s" [ngModel]="status()" (ngModelChange)="status.set($event)" class="inp"><option value="">All</option><option value="completed">Completed</option><option value="scheduled">Upcoming</option><option value="cancelled">Cancelled</option></select></div>
      </div>

      <p *ngIf="!rows().length" class="text-sm text-brand-muted text-center py-10">{{ store.activities().length ? 'No activities match these filters.' : 'No activities logged for ' + store.year() + ' yet.' }}</p>
      <div *ngIf="rows().length" class="overflow-x-auto -mx-4 sm:mx-0">
        <table class="w-full text-sm min-w-[820px]">
          <thead><tr class="text-brand-muted text-xs uppercase tracking-wide text-left">
            <th class="px-3 pb-2 font-medium">Date</th><th class="px-3 pb-2 font-medium">Activity</th><th class="px-3 pb-2 font-medium">Attendees</th>
            <th class="px-3 pb-2 font-medium">Absent</th><th class="px-3 pb-2 font-medium">Status</th><th class="px-3 pb-2 font-medium">Remarks / assessment</th><th class="px-3 pb-2"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            <tr *ngFor="let a of rows()" class="border-t border-brand-border align-top">
              <td class="px-3 py-2.5 whitespace-nowrap">{{ a.date | date:'d-MMM-yyyy' }}<span *ngIf="a.startTime" class="block text-[11px] text-brand-muted">{{ a.startTime }}</span></td>
              <td class="px-3 py-2.5"><span class="text-white">{{ a.title || a.type }}</span><span *ngIf="a.title" class="block text-[11px] text-brand-muted">{{ a.type }}</span>
                <span *ngIf="a.venue" class="block text-[11px] text-brand-muted"><app-icon name="map-pin" [size]="10"></app-icon> {{ a.venue }}</span></td>
              <td class="px-3 py-2.5">{{ st(a) === 'scheduled' ? '—' : a.attendeeCount }}</td>
              <td class="px-3 py-2.5">
                <ng-container *ngIf="st(a) === 'completed'">{{ a.absentMembers.length }}
                  <button *ngIf="a.absentMembers.length" type="button" class="text-xs text-gold-light hover:underline ml-1 min-h-[32px]" (click)="store.showActivity(a)">View Members</button></ng-container>
                <span *ngIf="st(a) !== 'completed'">—</span></td>
              <td class="px-3 py-2.5"><span class="text-[11px] px-2 py-0.5 rounded-full capitalize" [ngClass]="badge(a)">{{ st(a) === 'scheduled' ? 'upcoming' : st(a) }}</span></td>
              <td class="px-3 py-2.5 text-brand-muted max-w-[260px]"><span class="line-clamp-2">{{ a.remarks || '—' }}</span></td>
              <td class="px-3 py-2.5 text-right whitespace-nowrap">
                <button type="button" class="act" (click)="store.showActivity(a)" aria-label="View details"><app-icon name="eye" [size]="15"></app-icon></button>
                <ng-container *ngIf="store.canEdit()">
                  <button type="button" class="act" (click)="store.openActivity(a)" aria-label="Edit activity"><app-icon name="pencil" [size]="15"></app-icon></button>
                  <button type="button" class="act hover:!text-brand-error" (click)="store.deleteActivityTarget.set(a)" aria-label="Delete activity"><app-icon name="trash-2" [size]="15"></app-icon></button>
                </ng-container></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: [`
    .lbl { display:block; font-size:11px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; color:#e8b84b; margin-bottom:.3rem; }
    .inp { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); border-radius:.6rem; min-height:44px; padding:0 .75rem; font-size:.85rem; color:#e0e8f5; outline:none; } .inp:focus { border-color:rgba(232,184,75,.6); }
    .btn-gold { display:inline-flex; align-items:center; gap:.4rem; min-height:40px; padding:0 .9rem; border-radius:.6rem; font-size:.8rem; font-weight:600; color:#0d1525; background:linear-gradient(135deg,#e8b84b,#c9922a); }
    .btn-gold:focus-visible,.act:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }
    .act { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:.5rem; color:#6b7f99; } .act:hover { color:#e8b84b; background:#0d1a2e; }
  `]
})
export class ActivitiesTabComponent implements OnInit {
  store = inject(CellgroupWorkspaceStore);
  private route = inject(ActivatedRoute);
  months = MONTHS_LONG;
  q = signal(''); month = signal(0); status = signal('');
  st = statusOf;

  ngOnInit(): void { const s = this.route.snapshot.queryParamMap.get('status'); if (s && ['completed', 'scheduled', 'cancelled'].includes(s)) this.status.set(s); }

  count = (s: string) => this.store.activities().filter((a) => statusOf(a) === s).length;
  rows = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.store.activities().filter((a) =>
      (!this.month() || parseInt(a.date.slice(5, 7), 10) === this.month()) && (!this.status() || statusOf(a) === this.status()) &&
      (!q || `${a.title || ''} ${a.type} ${a.venue || ''} ${a.remarks || ''}`.toLowerCase().includes(q))
    ).sort((a, b) => (a.date < b.date ? 1 : -1));
  });
  badge(a: { status?: string }): string {
    const s = statusOf(a);
    return s === 'completed' ? 'bg-brand-green/15 text-brand-green' : s === 'scheduled' ? 'bg-blue-500/15 text-blue-300' : 'bg-brand-muted/20 text-brand-muted';
  }
}
