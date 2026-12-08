import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { ActivityRecord } from '../../../core/services/cellgroup-report.service';
import { MemberRecord } from '../../../core/services/member.service';
import { MONTHS_LONG, isExpected, memberAttendance } from '../../../core/utils/cellgroup-stats';
import { downloadCsv, toCsv } from '../../../core/utils/csv';
import { StatisticCardComponent } from '../../../shared/components/cards/statistic-card.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

// Attendance is read from the cellgroup's activity log (the same records the Overview and Reports use), so
// recording or correcting attendance here updates every number in the workspace.
@Component({
  selector: 'app-attendance-tab',
  host: { class: 'block min-w-0' },
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, StatisticCardComponent, IconComponent],
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div><h2 class="text-white font-semibold text-lg">Attendance — {{ store.year() }}</h2><p class="text-xs text-brand-muted">Counts come from activities marked completed.</p></div>
      <div class="flex gap-2">
        <button type="button" (click)="exportCsv()" class="btn-ghost"><app-icon name="download" [size]="15"></app-icon>Export Report</button>
        <button *ngIf="store.canEdit()" type="button" (click)="store.openActivity(null, 'attendance')" class="btn-gold"><app-icon name="clipboard-check" [size]="15"></app-icon>Record Attendance</button>
      </div>
    </div>

    <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" aria-label="Attendance summary">
      <app-statistic-card icon="clipboard-list" iconBg="bg-blue-500/70" label="Sessions logged" [value]="rows().length"></app-statistic-card>
      <app-statistic-card icon="bar-chart-3" iconBg="bg-cyan-600/70" label="Average attendance" [value]="avg() ?? '—'"></app-statistic-card>
      <app-statistic-card icon="user-check" iconBg="bg-brand-green/70" label="Highest" [value]="high() ?? '—'"></app-statistic-card>
      <app-statistic-card icon="user-x" iconBg="bg-brand-error/70" label="Lowest" [value]="low() ?? '—'"></app-statistic-card>
    </section>

    <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5 mb-4">
      <div class="flex flex-wrap gap-3 mb-4 items-end">
        <div><label class="lbl" for="at-from">From</label><input id="at-from" type="date" [ngModel]="from()" (ngModelChange)="from.set($event)" class="inp" /></div>
        <div><label class="lbl" for="at-to">To</label><input id="at-to" type="date" [ngModel]="to()" (ngModelChange)="to.set($event)" class="inp" /></div>
        <div><label class="lbl" for="at-type">Activity</label>
          <select id="at-type" [ngModel]="type()" (ngModelChange)="type.set($event)" class="inp"><option value="">All activities</option><option *ngFor="let t of types()" [value]="t">{{ t }}</option></select></div>
        <button *ngIf="from() || to() || type()" type="button" class="text-xs text-gold-light hover:underline min-h-[44px]" (click)="from.set(''); to.set(''); type.set('')">Clear filters</button>
      </div>

      <h3 class="text-white text-sm font-semibold mb-2">Attendance history</h3>
      <p *ngIf="!rows().length" class="text-sm text-brand-muted text-center py-8">No completed activities {{ from() || to() || type() ? 'match these filters' : 'have been logged for ' + store.year() }}.</p>
      <div *ngIf="rows().length" class="overflow-x-auto -mx-4 sm:mx-0">
        <table class="w-full text-sm min-w-[560px]">
          <thead><tr class="text-brand-muted text-xs uppercase tracking-wide text-left"><th class="px-3 pb-2 font-medium">Date</th><th class="px-3 pb-2 font-medium">Activity</th><th class="px-3 pb-2 font-medium">Attendees</th><th class="px-3 pb-2 font-medium">Absent</th><th class="px-3 pb-2"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            <tr *ngFor="let a of rows()" class="border-t border-brand-border" [class.bg-navy-input]="selected()?._id === a._id">
              <td class="px-3 py-2.5 whitespace-nowrap">{{ a.date | date:'d MMM yyyy' }}</td>
              <td class="px-3 py-2.5 text-white">{{ a.title || a.type }}<span *ngIf="a.title" class="block text-[11px] text-brand-muted">{{ a.type }}</span></td>
              <td class="px-3 py-2.5">{{ a.attendeeCount }}</td>
              <td class="px-3 py-2.5">{{ a.absentMembers.length }}</td>
              <td class="px-3 py-2.5 text-right whitespace-nowrap">
                <button type="button" class="link" (click)="selected.set(selected()?._id === a._id ? null : a)" [attr.aria-expanded]="selected()?._id === a._id">{{ selected()?._id === a._id ? 'Hide' : 'Present / absent' }}</button>
                <button *ngIf="store.canEdit()" type="button" class="act" (click)="store.openActivity(a, 'attendance')" [attr.aria-label]="'Edit attendance for ' + a.date"><app-icon name="pencil" [size]="15"></app-icon></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div *ngIf="selected() as s" class="grid sm:grid-cols-2 gap-3 mt-4">
        <div class="bg-navy-input rounded-lg p-3"><h4 class="text-xs font-semibold text-brand-green mb-1.5">Present ({{ presentOf(s).length }})</h4>
          <p *ngIf="!presentOf(s).length" class="text-xs text-brand-muted">No members listed.</p>
          <ul class="text-sm space-y-0.5 max-h-40 overflow-y-auto"><li *ngFor="let m of presentOf(s)">{{ m.firstName }} {{ m.lastName }}</li></ul></div>
        <div class="bg-navy-input rounded-lg p-3"><h4 class="text-xs font-semibold text-brand-error mb-1.5">Absent ({{ s.absentMembers.length }})</h4>
          <p *ngIf="!s.absentMembers.length" class="text-xs text-brand-muted">Nobody was marked absent.</p>
          <ul class="text-sm space-y-0.5 max-h-40 overflow-y-auto"><li *ngFor="let m of s.absentMembers">{{ m.firstName }} {{ m.lastName }}</li></ul></div>
        <p class="sm:col-span-2 text-[11px] text-brand-muted">Attendees may also include visitors, so the number can be higher than the members listed present.</p>
      </div>
    </section>

    <div class="grid lg:grid-cols-2 gap-4">
      <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5">
        <h3 class="text-white text-sm font-semibold mb-3">Monthly summary</h3>
        <table class="w-full text-sm"><thead><tr class="text-brand-muted text-xs uppercase text-left"><th class="pb-2 font-medium">Month</th><th class="pb-2 font-medium">Sessions</th><th class="pb-2 font-medium">Avg attendance</th></tr></thead>
          <tbody><tr *ngFor="let m of store.monthly(); let i = index" class="border-t border-brand-border">
            <td class="py-2">{{ months[i] }}</td><td class="py-2">{{ m.sessions || '—' }}</td>
            <td class="py-2" [class.text-brand-muted]="m.avg === null">{{ m.avg === null ? 'No records' : m.avg }}</td></tr></tbody></table>
      </section>

      <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5">
        <div class="flex items-center justify-between gap-2 mb-3"><h3 class="text-white text-sm font-semibold">Individual attendance</h3>
          <label class="sr-only" for="at-msearch">Search members</label>
          <input id="at-msearch" type="search" [ngModel]="msearch()" (ngModelChange)="msearch.set($event)" placeholder="Search member…" class="inp !min-h-[36px] w-44" /></div>
        <p *ngIf="!memberRows().length" class="text-sm text-brand-muted text-center py-6">No members found.</p>
        <div class="max-h-[420px] overflow-y-auto">
          <table *ngIf="memberRows().length" class="w-full text-sm"><thead class="sticky top-0 bg-navy-card"><tr class="text-brand-muted text-xs uppercase text-left"><th class="pb-2 font-medium">Member</th><th class="pb-2 font-medium">Present</th><th class="pb-2 font-medium">Absent</th><th class="pb-2 font-medium">Rate</th></tr></thead>
            <tbody><tr *ngFor="let r of memberRows()" class="border-t border-brand-border">
              <td class="py-2"><button type="button" class="link !text-brand-text hover:!text-gold-light" (click)="store.openMemberDrawer(r.m)">{{ r.m.firstName }} {{ r.m.lastName }}</button></td>
              <td class="py-2">{{ r.a.present }}</td><td class="py-2">{{ r.a.absent }}</td>
              <td class="py-2" [attr.title]="r.a.pct === null ? 'Needs 3+ activities and an expected member' : ''">{{ r.a.pct === null ? '—' : r.a.pct + '%' }}</td></tr></tbody></table>
        </div>
        <p class="text-[11px] text-brand-muted mt-2">A member not listed as absent counts as present. Rates need 3 or more completed activities; inactive and other-church members are not rated.</p>
      </section>
    </div>
  `,
  styles: [`
    .lbl { display:block; font-size:11px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; color:#e8b84b; margin-bottom:.3rem; }
    .inp { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); border-radius:.6rem; min-height:44px; padding:0 .75rem; font-size:.85rem; color:#e0e8f5; outline:none; } .inp:focus { border-color:rgba(232,184,75,.6); }
    .btn-ghost,.btn-gold { display:inline-flex; align-items:center; gap:.4rem; min-height:40px; padding:0 .9rem; border-radius:.6rem; font-size:.8rem; font-weight:600; }
    .btn-ghost { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); color:#e0e8f5; } .btn-gold { color:#0d1525; background:linear-gradient(135deg,#e8b84b,#c9922a); }
    .btn-ghost:focus-visible,.btn-gold:focus-visible,.link:focus-visible,.act:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }
    .link { font-size:.75rem; color:#e8b84b; min-height:36px; padding:0 .4rem; } .link:hover { text-decoration:underline; }
    .act { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:.5rem; color:#6b7f99; } .act:hover { color:#e8b84b; background:#0d1a2e; }
  `]
})
export class AttendanceTabComponent {
  store = inject(CellgroupWorkspaceStore);
  months = MONTHS_LONG;
  from = signal(''); to = signal(''); type = signal(''); msearch = signal('');
  selected = signal<ActivityRecord | null>(null);

  types = computed(() => [...new Set(this.store.held().map((a) => a.type))]);
  rows = computed(() => this.store.held().filter((a) => (!this.from() || a.date >= this.from()) && (!this.to() || a.date <= this.to()) && (!this.type() || a.type === this.type()))
    .sort((a, b) => (a.date < b.date ? 1 : -1)));
  counts = computed(() => this.rows().map((a) => a.attendeeCount));
  avg = computed(() => (this.counts().length ? Math.round(this.counts().reduce((a, b) => a + b, 0) / this.counts().length) : null));
  high = computed(() => (this.counts().length ? Math.max(...this.counts()) : null));
  low = computed(() => (this.counts().length ? Math.min(...this.counts()) : null));

  memberRows = computed(() => {
    const q = this.msearch().trim().toLowerCase();
    return this.store.members().filter((m) => !q || `${m.firstName} ${m.lastName}`.toLowerCase().includes(q))
      .map((m) => ({ m, a: memberAttendance(m, this.rows()) }));
  });

  presentOf(a: ActivityRecord): MemberRecord[] {
    const absent = new Set(a.absentMembers.map((m) => m._id));
    return this.store.members().filter((m) => isExpected(m) && !absent.has(m._id));
  }

  exportCsv(): void {
    const r = this.store.report(); if (!r) return;
    const csv = [
      toCsv([`Attendance Report ${r.year}`, r.cellgroup.name], [['Average attendance', this.avg() ?? ''], ['Sessions', this.rows().length]]),
      toCsv(['Date', 'Activity', 'Type', 'Attendees', 'Members absent'], [...this.rows()].reverse().map((a) => [a.date, a.title || '', a.type, a.attendeeCount, a.absentMembers.map((m) => `${m.firstName} ${m.lastName}`).join('; ')])),
      toCsv(['Member', 'Present', 'Absent', 'Rate'], this.memberRows().map((x) => [`${x.m.firstName} ${x.m.lastName}`, x.a.present, x.a.absent, x.a.pct === null ? '' : x.a.pct + '%']))
    ].join('\r\n\r\n');
    downloadCsv(`attendance-${r.cellgroup.name.replace(/[^a-z0-9]+/gi, '-')}-${r.year}.csv`, csv);
  }
}
