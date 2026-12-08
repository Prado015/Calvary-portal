import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { MONTHS_LONG, isHeld, money, monthlyAttendance, statusOf } from '../../../core/utils/cellgroup-stats';
import { ministryText, occupationText, statusLabel } from '../../../core/utils/member-status';
import { downloadCsv, toCsv } from '../../../core/utils/csv';
import { CHURCH } from '../../../core/config/church.config';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface Section { heading: string; headers: string[]; rows: (string | number)[][]; }
type ReportKey = 'monitoring' | 'members' | 'attendance' | 'activities' | 'mtm' | 'annual';

// Every report is built from the selected cellgroup's own loaded records — nothing here can reach another group or ministry.
@Component({
  selector: 'app-reports-tab',
  host: { class: 'block min-w-0' },
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5 mb-4 print:hidden">
      <h2 class="text-white font-semibold text-lg mb-1">Reports</h2>
      <p class="text-xs text-brand-muted mb-4">Choose a report, narrow it down, check the preview, then export.</p>
      <div class="flex flex-wrap gap-3 items-end">
        <div class="min-w-[230px] flex-1"><label class="lbl" for="rp-type">Report</label>
          <select id="rp-type" [ngModel]="type()" (ngModelChange)="type.set($event)" class="inp w-full"><option *ngFor="let t of available()" [value]="t.key">{{ t.label }}</option></select></div>
        <div><label class="lbl" for="rp-y">Year</label><select id="rp-y" [ngModel]="store.year()" (ngModelChange)="store.setYear(+$event)" class="inp"><option *ngFor="let y of store.yearOptions" [ngValue]="y">{{ y }}</option></select></div>
        <div><label class="lbl" for="rp-m">Month</label><select id="rp-m" [ngModel]="month()" (ngModelChange)="month.set(+$event)" class="inp"><option [ngValue]="0">Whole year</option><option *ngFor="let n of months; let i = index" [ngValue]="i + 1">{{ n }}</option></select></div>
        <div><label class="lbl" for="rp-f">From</label><input id="rp-f" type="date" [ngModel]="from()" (ngModelChange)="from.set($event)" class="inp" /></div>
        <div><label class="lbl" for="rp-t">To</label><input id="rp-t" type="date" [ngModel]="to()" (ngModelChange)="to.set($event)" class="inp" /></div>
      </div>
      <p class="text-[11px] text-brand-muted mt-2">Month and date range apply to activity, attendance and MTM Fund rows. The member directory always lists the current roster.</p>
      <div class="flex flex-wrap gap-2 mt-4">
        <button type="button" class="btn-gold" (click)="exportCsv()"><app-icon name="download" [size]="15"></app-icon>Export CSV</button>
        <button type="button" class="btn-ghost" (click)="exportPdf()" [disabled]="busy()"><app-icon name="file-text" [size]="15"></app-icon>{{ busy() ? 'Preparing…' : 'Export PDF' }}</button>
        <button type="button" class="btn-ghost" (click)="print()"><app-icon name="printer" [size]="15"></app-icon>Print</button>
      </div>
      <p *ngIf="error()" class="text-brand-error text-sm mt-3" role="alert">{{ error() }}</p>
    </section>

    <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-6 print:bg-white print:text-black print:border-0 print:p-0" aria-label="Report preview">
      <header class="mb-4">
        <p class="text-[11px] uppercase tracking-widest text-gold-light print:text-black">{{ church.name }}</p>
        <h3 class="text-white text-lg font-bold print:text-black">{{ title() }}</h3>
        <p class="text-xs text-brand-muted print:text-black">{{ store.report()?.cellgroup?.name }} · {{ store.report()?.cellgroup?.department?.name }} · {{ period() }}</p>
      </header>
      <div *ngFor="let s of sections()" class="mb-6">
        <h4 class="text-sm font-semibold text-white print:text-black mb-2">{{ s.heading }}</h4>
        <p *ngIf="!s.rows.length" class="text-sm text-brand-muted">No records for this selection.</p>
        <div *ngIf="s.rows.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead><tr class="text-brand-muted print:text-black text-xs uppercase tracking-wide text-left"><th *ngFor="let h of s.headers" class="px-3 py-2 font-medium bg-navy-input print:bg-gray-200 whitespace-nowrap">{{ h }}</th></tr></thead>
            <tbody><tr *ngFor="let r of s.rows" class="border-t border-brand-border print:border-gray-300"><td *ngFor="let c of r" class="px-3 py-2 print:text-black align-top">{{ c }}</td></tr></tbody>
          </table>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .lbl { display:block; font-size:11px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; color:#e8b84b; margin-bottom:.3rem; }
    .inp { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); border-radius:.6rem; min-height:44px; padding:0 .75rem; font-size:.85rem; color:#e0e8f5; outline:none; } .inp:focus { border-color:rgba(232,184,75,.6); }
    .btn-ghost,.btn-gold { display:inline-flex; align-items:center; gap:.4rem; min-height:44px; padding:0 1rem; border-radius:.6rem; font-size:.85rem; font-weight:600; }
    .btn-ghost { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); color:#e0e8f5; } .btn-ghost:disabled { opacity:.6; } .btn-gold { color:#0d1525; background:linear-gradient(135deg,#e8b84b,#c9922a); }
    .btn-ghost:focus-visible,.btn-gold:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }
  `]
})
export class ReportsTabComponent {
  store = inject(CellgroupWorkspaceStore);
  church = CHURCH;
  months = MONTHS_LONG;
  type = signal<ReportKey>('monitoring');
  month = signal(0); from = signal(''); to = signal('');
  busy = signal(false); error = signal('');

  private all: { key: ReportKey; label: string; finance?: boolean }[] = [
    { key: 'monitoring', label: 'Cellgroup Monitoring Report' }, { key: 'members', label: 'Member Directory Report' },
    { key: 'attendance', label: 'Attendance Report' }, { key: 'activities', label: 'Activity Report' },
    { key: 'mtm', label: 'MTM Fund Report', finance: true }, { key: 'annual', label: 'Annual Cellgroup Summary' }
  ];
  available = computed(() => this.all.filter((t) => !t.finance || this.store.canSeeFinance()));
  title = computed(() => this.all.find((t) => t.key === this.type())?.label || '');
  period = computed(() => {
    const y = this.store.year();
    if (this.from() || this.to()) return `${this.from() || 'start'} to ${this.to() || 'today'}`;
    return this.month() ? `${MONTHS_LONG[this.month() - 1]} ${y}` : String(y);
  });

  private inRange = (date: string): boolean => (!this.month() || parseInt(date.slice(5, 7), 10) === this.month()) && (!this.from() || date >= this.from()) && (!this.to() || date <= this.to());

  sections = computed<Section[]>(() => {
    const r = this.store.report(); if (!r) return [];
    const y = this.store.year();
    const acts = this.store.activities().filter((a) => this.inRange(a.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const held = acts.filter(isHeld);
    const names = (a: { absentMembers: { firstName: string; lastName: string }[] }) => a.absentMembers.map((m) => `${m.firstName} ${m.lastName}`).join('; ');
    const overview: Section = { heading: 'Cellgroup', headers: ['Item', 'Detail'], rows: [['Cellgroup', r.cellgroup.name], ['Ministry', r.cellgroup.department.name], ['Leader', r.cellgroup.leaderName || '—'], ['Assistant leaders', r.cellgroup.assistantLeaders.join(', ') || '—']] };
    const memberRows = (gender: string) => this.store.members().filter((m) => (gender === 'Other' ? m.gender !== 'Male' && m.gender !== 'Female' : m.gender === gender))
      .map((m) => [`${m.firstName} ${m.lastName}`, m.age ?? '', statusLabel(m.status), m.location || '', occupationText(m), ministryText(m), m.cgPosition || 'Member']);
    const mh = ['Name', 'Age', 'Status', 'Location', 'Student / Working', 'Ministry', 'Group role'];
    const activityRows = acts.map((a) => [a.date, a.title || a.type, a.title ? a.type : '', statusOf(a), isHeld(a) ? a.attendeeCount : '', isHeld(a) ? names(a) : '', a.venue || '', a.remarks || '']);
    const ah = ['Date', 'Activity', 'Type', 'Status', 'Attendees', 'Members absent', 'Venue', 'Remarks / assessment'];
    const attendanceSec: Section = { heading: 'Attendance per activity', headers: ['Date', 'Activity', 'Attendees', 'Members absent'], rows: held.map((a) => [a.date, a.title || a.type, a.attendeeCount, names(a) || '—']) };
    const fundRows = this.store.canSeeFinance() ? MONTHS_LONG.map((n, i) => ({ n, i, cur: this.store.funds().find((f) => f.year === y && f.month === i + 1), prev: this.store.funds().find((f) => f.year === y - 1 && f.month === i + 1) }))
      .filter((x) => !this.month() || x.i + 1 === this.month()).filter((x) => !(this.from() || this.to()) || !x.cur?.dateSubmitted || this.inRange(x.cur.dateSubmitted)) : [];
    const fundSec: Section = { heading: `MTM Fund ${y}`, headers: ['Month', 'MTM Fund', 'Date submitted', 'Remarks', `${y - 1} MTM Fund`],
      rows: fundRows.map((x) => [x.n, x.cur ? money(x.cur.amount) : 'Not recorded', x.cur?.dateSubmitted || '', x.cur?.remarks || '', x.prev ? money(x.prev.amount) : '—']) };
    const avg = held.length ? Math.round(held.reduce((a, b) => a + b.attendeeCount, 0) / held.length) : null;

    switch (this.type()) {
      case 'members': return [overview, { heading: `Members (${this.store.members().length})`, headers: mh, rows: this.store.members().map((m) => [`${m.firstName} ${m.lastName}`, m.age ?? '', statusLabel(m.status), m.location || '', occupationText(m), ministryText(m), m.cgPosition || 'Member']) }];
      case 'attendance': return [{ heading: 'Summary', headers: ['Item', 'Value'], rows: [['Activities held', held.length], ['Average attendance', avg ?? 'No records']] }, attendanceSec];
      case 'activities': return [{ heading: `Activities (${acts.length})`, headers: ah, rows: activityRows }];
      case 'mtm': return [fundSec];
      case 'annual': {
        const s = r.summary; const m = monthlyAttendance(this.store.activities());
        return [overview,
          { heading: 'Membership', headers: ['Status', 'Members'], rows: [['Total on roster', s.roster], ['Active', s.active], ['Sunday goer only', s.sundayGoer], ['Bible study', s.bibleStudy], ['From other church', s.otherChurch], ['Inactive', s.inactive]] },
          { heading: 'Attendance by month', headers: ['Month', 'Activities held', 'Average attendance'], rows: m.map((x, i) => [MONTHS_LONG[i], x.sessions || '—', x.avg === null ? 'No records' : x.avg]) },
          ...(this.store.canSeeFinance() ? [{ heading: `MTM Fund ${y}`, headers: ['Item', 'Value'], rows: [['Total', money(s.fundTotal)], ['Months recorded', `${s.fundMonthsRecorded} of 12`]] as (string | number)[][] }] : [])];
      }
      default: return [overview,
        { heading: 'Male members', headers: mh, rows: memberRows('Male') }, { heading: 'Female members', headers: mh, rows: memberRows('Female') },
        ...(memberRows('Other').length ? [{ heading: 'Gender not set', headers: mh, rows: memberRows('Other') }] : []),
        { heading: `Activity log — ${y}`, headers: ah, rows: activityRows },
        ...(this.store.canSeeFinance() ? [fundSec] : [])];
    }
  });

  private fileBase(): string { const r = this.store.report(); return `${this.type()}-${(r?.cellgroup.name || 'cellgroup').replace(/[^a-z0-9]+/gi, '-')}-${this.store.year()}`; }

  /** The original Cellgroup Monitoring CSV, byte-for-byte the same layout and file name as before the redesign. */
  private legacyMonitoringCsv(): void {
    const r = this.store.report()!; const y = r.year;
    const mem = (list: any[]) => list.map((m) => [`${m.firstName} ${m.lastName}`, m.age ?? '', m.location || '', statusLabel(m.status), occupationText(m), ministryText(m)]);
    const head = ['Name', 'Age', 'Location', 'Status', 'Student / Working', 'Ministry'];
    const absent = (a: any) => a.absentMembers.map((m: any) => `${m.firstName} ${m.lastName}`).join(', ');
    const fundRows = this.store.canSeeFinance() ? MONTHS_LONG.map((n, i) => ({ n, cur: this.store.funds().find((f) => f.year === y && f.month === i + 1), prev: this.store.funds().find((f) => f.year === y - 1 && f.month === i + 1) })) : [];
    const tot = (k: 'cur' | 'prev') => fundRows.reduce((a, x) => a + (x[k]?.amount || 0), 0);
    const parts = [
      toCsv([`Cell Group Monitoring Report ${y}`, r.cellgroup.name], [['Leader', r.cellgroup.leaderName], ['Assistant leaders', r.cellgroup.assistantLeaders.join('; ')]]),
      toCsv(['MALE MEMBERS'], []), toCsv(head, mem(r.members.male)), toCsv(['FEMALE MEMBERS'], []), toCsv(head, mem(r.members.female)),
      ...(r.members.unspecified.length ? [toCsv(['GENDER NOT SET'], []), toCsv(head, mem(r.members.unspecified))] : []),
      toCsv(['ACTIVITY LOG'], []),
      toCsv(['Date', 'Type of activity', 'No. attendees', 'Members absent', 'Remarks / assessment'], r.activities.map((a) => [a.date, a.type, a.attendeeCount, absent(a), a.remarks])),
      ...(this.store.canSeeFinance() ? [toCsv([`MTM FUND ${y}`], []), toCsv(['Month', 'MTM Fund', 'Date submitted', 'Remarks', `${y - 1} MTM Fund`],
        [...fundRows.map((x) => [x.n, x.cur?.amount ?? '', x.cur?.dateSubmitted || '', x.cur?.remarks || '', x.prev?.amount ?? '']), ['TOTAL', tot('cur'), '', '', tot('prev')]])] : [])
    ];
    downloadCsv(`cellgroup-${r.cellgroup.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}-${y}.csv`, parts.join('\r\n\r\n'));
  }

  exportCsv(): void {
    const r = this.store.report(); if (!r) return;
    if (this.type() === 'monitoring' && !this.month() && !this.from() && !this.to()) return this.legacyMonitoringCsv();
    const parts = [toCsv([this.title(), r.cellgroup.name, this.period()], []), ...this.sections().flatMap((s) => [toCsv([s.heading.toUpperCase()], []), toCsv(s.headers, s.rows)])];
    downloadCsv(`${this.fileBase()}.csv`, parts.join('\r\n\r\n'));
  }

  async exportPdf(): Promise<void> {
    this.busy.set(true); this.error.set('');
    try {
      const [{ jsPDF }, tableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
      const mod: any = tableModule;
      const autoTable: any = [mod.autoTable, mod.default, mod.default?.autoTable, mod.default?.default].find((f) => typeof f === 'function');
      if (!autoTable) throw new Error('PDF table plugin did not load');
      const doc: any = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      const r = this.store.report()!; const W = doc.internal.pageSize.getWidth(); const M = 32;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(150, 110, 30); doc.text(this.church.name.toUpperCase(), M, 40);
      doc.setFontSize(18); doc.setTextColor(0, 0, 0); doc.text(this.title(), M, 62);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(80, 80, 80);
      doc.text(`${r.cellgroup.name} · ${r.cellgroup.department.name} · ${this.period()}`, M, 78);
      let y = 96;
      for (const s of this.sections()) {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(0, 0, 0); doc.text(s.heading, M, y + 10);
        autoTable(doc, { startY: y + 16, head: [s.headers], body: s.rows.length ? s.rows.map((row) => row.map(String)) : [['No records for this selection.']],
          margin: { left: M, right: M }, styles: { fontSize: 8, cellPadding: 3 }, headStyles: { fillColor: [13, 21, 37], textColor: [232, 184, 75] }, theme: 'grid' });
        y = (doc as any).lastAutoTable.finalY + 22;
        if (y > doc.internal.pageSize.getHeight() - 80) { doc.addPage(); y = 40; }
      }
      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120, 120, 120); doc.text(`${this.church.footer} · Page ${i} of ${pages}`, W / 2, doc.internal.pageSize.getHeight() - 16, { align: 'center' }); }
      doc.save(`${this.fileBase()}.pdf`);
    } catch (e: any) {
      this.error.set('Could not create the PDF: ' + (e?.message || 'unknown error'));
    } finally { this.busy.set(false); }
  }

  print(): void { window.print(); }
}
