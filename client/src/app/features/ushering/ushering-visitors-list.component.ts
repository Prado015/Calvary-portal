import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VisitorService } from '../../core/services/visitor.service';
import { DepartmentService, DepartmentRecord } from '../../core/services/department.service';
import { CellgroupService, CellgroupRecord } from '../../core/services/cellgroup.service';
import { AuthService } from '../../core/services/auth.service';
import { PageHeaderComponent } from '../../shared/components/common/page-header.component';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const SERVICES = ['Sunday Divine Service', 'Sunday Growth Class', 'Wednesday Bible Study', 'Friday Service', 'Special Event'];
const STAGES = ['Visitor', '2nd Visit', 'Cell Group', 'Bible Study', 'Water Baptism', 'Member'];
const INTERESTS = ['Bible Study', 'Cell Group', 'Water Baptism', 'Ministry', 'Prayer'];
const STEPS = ['Called', 'Texted', 'Visited at home', 'Invited to cell group', 'Came for a 2nd visit', 'Other'];
const blank = () => ({
  name: '', contact: '', address: '', gender: '', age: '' as string | number, civilStatus: '', date: today(), serviceName: SERVICES[0], invitedBy: '',
  firstTime: 'yes', visitorType: 'First Time Visitor', churchAffiliation: 'None', churchName: '', churchCity: '', pastorName: '',
  prayerRequest: '', interests: [] as string[], needsFollowUp: 'yes', followUpWorker: '', department: '', cellgroup: ''
});

// The ushering team's visitor desk: register everyone who comes through the door, send each visitor to a ministry
// (they then appear on that ministry's Visitors page), and keep a follow-up history.
@Component({
  selector: 'app-ushering-visitors',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, PageHeaderComponent],
  template: `
    <app-page-header title="Visitors" subtitle="Register visitors and send each one to a ministry">
      <button actions *ngIf="canManage" type="button" (click)="openForm(null)" class="h-11 px-5 rounded-brand bg-gold-btn text-navy text-sm font-semibold">Register Visitor</button>
    </app-page-header>

    <!-- numbers -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
      <div class="bg-navy-card border border-brand-border rounded-brand p-3"><p class="text-xs text-brand-muted">Shown</p><p class="text-2xl font-bold text-white">{{ rows.length }}</p></div>
      <div class="bg-navy-card border border-brand-border rounded-brand p-3"><p class="text-xs text-brand-muted">First-time</p><p class="text-2xl font-bold text-white">{{ countWhere('firstTime', 'yes') }}</p></div>
      <div class="bg-navy-card border rounded-brand p-3" [ngClass]="waiting ? 'border-gold/50' : 'border-brand-border'"><p class="text-xs text-brand-muted">Waiting for a ministry</p><p class="text-2xl font-bold" [ngClass]="waiting ? 'text-gold-light' : 'text-white'">{{ waiting }}</p></div>
      <div class="bg-navy-card border border-brand-border rounded-brand p-3"><p class="text-xs text-brand-muted">Need follow-up</p><p class="text-2xl font-bold text-white">{{ countWhere('needsFollowUp', 'yes') }}</p></div>
    </div>

    <!-- filters -->
    <div class="flex flex-col sm:flex-row gap-2 mb-4">
      <input [(ngModel)]="search" (ngModelChange)="load()" placeholder="Search by name…" class="flex-1 bg-navy-input border border-brand-border rounded-brand text-sm px-4 h-11 text-brand-text outline-none" />
      <input type="date" [(ngModel)]="dateFilter" (ngModelChange)="load()" class="h-11 bg-navy-input border border-brand-border rounded-brand text-sm px-3 text-brand-text" />
      <select [(ngModel)]="ministryFilter" (ngModelChange)="load()" class="h-11 bg-navy-input border border-brand-border rounded-brand text-sm px-3 text-brand-text">
        <option value="">All ministries</option>
        <option value="none">Waiting for a ministry</option>
        <option *ngFor="let d of ministries" [value]="d._id">{{ d.name }}</option>
      </select>
      <button *ngIf="search || dateFilter || ministryFilter" type="button" (click)="clearFilters()" class="h-11 px-4 rounded-brand border border-brand-border bg-navy-card text-sm text-brand-muted">Clear</button>
    </div>

    <p *ngIf="message" class="mb-4 text-sm text-brand-green bg-brand-green/10 border border-brand-green/30 rounded-lg px-4 py-3">{{ message }}</p>
    <p *ngIf="error" class="mb-4 text-sm text-brand-error">{{ error }}</p>
    <div *ngIf="loading" class="text-center py-12 text-brand-muted text-sm">Loading…</div>
    <div *ngIf="!loading && !rows.length" class="text-center py-12 text-brand-muted text-sm">No visitors found.</div>

    <!-- visitor cards -->
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div *ngFor="let v of rows" class="bg-navy-card border border-brand-border rounded-brand p-4 flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="font-semibold text-white leading-snug break-words">{{ v.name }}</p>
            <p class="text-xs text-brand-muted">{{ v.visitorNumber }} · {{ v.date | date: 'MMM d, y' }}</p>
          </div>
          <span class="text-[11px] font-medium px-2.5 py-1 rounded shrink-0" [ngClass]="v.firstTime === 'yes' ? 'bg-brand-green/15 text-brand-green' : 'bg-blue-500/15 text-blue-400'">{{ v.firstTime === 'yes' ? 'First time' : 'Returning' }}</span>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <span class="text-[11px] px-2.5 py-1 rounded" [ngClass]="v.department ? 'bg-gold/15 text-gold-light' : 'bg-brand-error/15 text-brand-error'">
            {{ v.department ? v.department.name + (v.cellgroup ? ' · ' + v.cellgroup.name : '') : 'Waiting for a ministry' }}
          </span>
          <span *ngIf="v.discipleshipStage && v.discipleshipStage !== 'Visitor'" class="text-[11px] px-2.5 py-1 rounded bg-blue-500/15 text-blue-400">{{ v.discipleshipStage }}</span>
        </div>

        <div class="text-xs text-brand-muted space-y-0.5">
          <p *ngIf="v.contact">Contact: <a [href]="'tel:' + clean(v.contact)" class="text-brand-text underline decoration-dotted">{{ v.contact }}</a></p>
          <p *ngIf="v.serviceName">Service: <span class="text-brand-text">{{ v.serviceName }}</span></p>
          <p *ngIf="v.invitedBy">Invited by: <span class="text-brand-text">{{ v.invitedBy }}</span></p>
          <p *ngIf="v.prayerRequest">Prayer request: <span class="text-brand-text">{{ v.prayerRequest }}</span></p>
          <p *ngIf="v.nextFollowUpDate">Next follow-up: <span class="text-brand-text">{{ v.nextFollowUpDate | date: 'MMM d' }}</span></p>
        </div>

        <!-- send to a ministry -->
        <div *ngIf="canManage" class="mt-auto space-y-2">
          <select [(ngModel)]="pick(v).department" (ngModelChange)="onPick(v)" class="w-full h-11 bg-navy-input border border-brand-border rounded-brand text-sm px-3 text-brand-text">
            <option value="">{{ v.department ? 'Move to another ministry…' : 'Send to a ministry…' }}</option>
            <option *ngFor="let d of ministries" [value]="d._id">{{ d.name }}</option>
          </select>
          <select *ngIf="pick(v).department && cellgroupsFor(pick(v).department).length" [(ngModel)]="pick(v).cellgroup" class="w-full h-11 bg-navy-input border border-brand-border rounded-brand text-sm px-3 text-brand-text">
            <option value="">Cellgroup (optional)</option>
            <option *ngFor="let c of cellgroupsFor(pick(v).department)" [value]="c._id">{{ c.name }}</option>
          </select>
          <button *ngIf="pick(v).department" type="button" (click)="assign(v)" [disabled]="pick(v).busy"
                  class="w-full h-11 rounded-brand bg-gold-btn text-navy text-sm font-semibold disabled:opacity-50">{{ pick(v).busy ? 'Sending…' : 'Send' }}</button>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" (click)="openTimeline(v)" class="h-10 rounded-brand bg-navy-input border border-brand-border text-sm text-brand-text">Follow-up ({{ v.followUpTimeline?.length || 0 }})</button>
            <button type="button" (click)="openForm(v)" class="h-10 rounded-brand bg-navy-input border border-brand-border text-sm text-brand-text">Edit</button>
          </div>
        </div>
        <button *ngIf="!canManage" type="button" (click)="openTimeline(v)" class="mt-auto h-10 rounded-brand bg-navy-input border border-brand-border text-sm text-brand-text">View follow-up</button>
      </div>
    </div>

    <!-- Register / edit -->
    <div *ngIf="formOpen" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <form (ngSubmit)="save()" class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <h3 class="text-white font-bold mb-4">{{ editing ? 'Edit visitor' : 'Register visitor' }}</h3>

        <input [(ngModel)]="form.name" name="name" required placeholder="Full name" class="inp mb-3" />
        <div class="grid grid-cols-2 gap-3 mb-3">
          <input [(ngModel)]="form.contact" name="contact" placeholder="Contact number" class="inp" />
          <input type="date" [(ngModel)]="form.date" name="date" class="inp" />
        </div>
        <input [(ngModel)]="form.address" name="address" placeholder="Address" class="inp mb-3" />
        <div class="grid grid-cols-3 gap-3 mb-3">
          <select [(ngModel)]="form.gender" name="gender" class="inp"><option value="">Gender</option><option>Male</option><option>Female</option></select>
          <input type="number" min="0" max="120" [(ngModel)]="form.age" name="age" placeholder="Age" class="inp" />
          <select [(ngModel)]="form.civilStatus" name="civilStatus" class="inp"><option value="">Civil status</option><option>Single</option><option>Married</option><option>Widowed</option><option>Separated</option></select>
        </div>

        <div class="grid grid-cols-2 gap-3 mb-3">
          <input list="services" [(ngModel)]="form.serviceName" name="serviceName" placeholder="Service attended" class="inp" />
          <datalist id="services"><option *ngFor="let s of services" [value]="s"></option></datalist>
          <input [(ngModel)]="form.invitedBy" name="invitedBy" placeholder="Invited by" class="inp" />
        </div>
        <div class="grid grid-cols-2 gap-3 mb-3">
          <select [(ngModel)]="form.firstTime" name="firstTime" class="inp"><option value="yes">First time here</option><option value="no">Has been before</option></select>
          <select [(ngModel)]="form.visitorType" name="visitorType" class="inp">
            <option>First Time Visitor</option><option>Returning Visitor</option><option>From Another UPC Church</option><option>Transfer Member</option>
          </select>
        </div>
        <select [(ngModel)]="form.churchAffiliation" name="churchAffiliation" class="inp mb-3">
          <option value="None">No church affiliation</option><option value="UPC">From a UPC church</option><option value="Other">From another church</option>
        </select>
        <div *ngIf="form.churchAffiliation !== 'None'" class="grid grid-cols-3 gap-3 mb-3">
          <input [(ngModel)]="form.churchName" name="churchName" placeholder="Church name" class="inp" />
          <input [(ngModel)]="form.churchCity" name="churchCity" placeholder="City" class="inp" />
          <input [(ngModel)]="form.pastorName" name="pastorName" placeholder="Pastor" class="inp" />
        </div>

        <input [(ngModel)]="form.prayerRequest" name="prayerRequest" placeholder="Prayer request (optional)" class="inp mb-3" />
        <p class="lbl">Interested in</p>
        <div class="flex flex-wrap gap-2 mb-3">
          <button *ngFor="let i of interests" type="button" (click)="toggleInterest(i)" class="h-9 px-3 rounded-full border text-xs transition-colors"
                  [ngClass]="form.interests.includes(i) ? 'bg-gold/15 border-gold/60 text-gold-light' : 'bg-navy-input border-brand-border text-brand-muted'">{{ i }}</button>
        </div>

        <div class="grid grid-cols-2 gap-3 mb-3">
          <select [(ngModel)]="form.needsFollowUp" name="needsFollowUp" class="inp"><option value="yes">Needs follow-up</option><option value="no">No follow-up needed</option></select>
          <input [(ngModel)]="form.followUpWorker" name="followUpWorker" placeholder="Follow-up by (name)" class="inp" />
        </div>

        <ng-container *ngIf="!editing">
          <p class="lbl">Send to a ministry now (optional)</p>
          <select [(ngModel)]="form.department" (ngModelChange)="onFormDepartment()" name="department" class="inp mb-3">
            <option value="">Decide later (stays in "Waiting for a ministry")</option>
            <option *ngFor="let d of ministries" [value]="d._id">{{ d.name }}</option>
          </select>
          <select *ngIf="form.department && cellgroupsFor(form.department).length" [(ngModel)]="form.cellgroup" name="cellgroup" class="inp mb-3">
            <option value="">Cellgroup (optional)</option>
            <option *ngFor="let c of cellgroupsFor(form.department)" [value]="c._id">{{ c.name }}</option>
          </select>
        </ng-container>

        <p *ngIf="formError" class="text-brand-error text-sm mb-3">{{ formError }}</p>
        <div class="flex gap-3">
          <button type="button" (click)="formOpen = false" class="flex-1 h-11 rounded-brand bg-navy-input border border-brand-border text-sm text-brand-text">Cancel</button>
          <button type="submit" [disabled]="saving" class="flex-1 h-11 rounded-brand bg-gold-btn text-navy text-sm font-semibold disabled:opacity-60">{{ saving ? 'Saving…' : editing ? 'Save changes' : 'Register' }}</button>
        </div>
      </form>
    </div>

    <!-- Follow-up history -->
    <div *ngIf="tlFor" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <h3 class="text-white font-bold">Follow-up</h3>
        <p class="text-sm text-brand-muted mb-4">{{ tlFor.name }} · {{ tlFor.discipleshipStage }}</p>

        <form *ngIf="canManage" (ngSubmit)="addStep()" class="mb-5">
          <select [(ngModel)]="tl.title" name="tlTitle" class="inp mb-2"><option *ngFor="let s of steps" [value]="s">{{ s }}</option></select>
          <input [(ngModel)]="tl.subtitle" name="tlNote" maxlength="300" placeholder="What happened? (optional)" class="inp mb-2" />
          <div class="grid grid-cols-2 gap-2 mb-3">
            <select [(ngModel)]="tl.stage" name="tlStage" class="inp"><option value="">Stage: keep</option><option *ngFor="let s of stages" [value]="s">{{ s }}</option></select>
            <input type="date" [(ngModel)]="tl.next" name="tlNext" title="Next follow-up date" class="inp" />
          </div>
          <p *ngIf="tlError" class="text-brand-error text-sm mb-2">{{ tlError }}</p>
          <button type="submit" [disabled]="tlBusy" class="w-full h-11 rounded-brand bg-gold-btn text-navy text-sm font-semibold disabled:opacity-60">{{ tlBusy ? 'Saving…' : 'Add to history' }}</button>
        </form>

        <p *ngIf="!tlFor.followUpTimeline?.length" class="text-sm text-brand-muted">No follow-up yet.</p>
        <ul class="space-y-2">
          <li *ngFor="let e of reversed(tlFor.followUpTimeline)" class="bg-navy-input rounded-lg px-3 py-2 text-sm">
            <div class="flex justify-between gap-2 text-xs text-brand-muted"><span>{{ e.title }}<span *ngIf="e.author"> · {{ e.author }}</span></span><span>{{ e.date | date: 'MMM d, h:mm a' }}</span></div>
            <p *ngIf="e.subtitle" class="text-brand-text mt-1 break-words">{{ e.subtitle }}</p>
          </li>
        </ul>
        <button type="button" (click)="tlFor = null" class="w-full h-11 mt-5 rounded-brand bg-navy-input border border-brand-border text-sm text-brand-text">Close</button>
      </div>
    </div>
  `,
  styles: [`.inp { width:100%; background:#0d1a2e; border:1px solid rgba(255,255,255,0.08); border-radius:14px; font-size:14px; padding:11px 14px; color:#e0e8f5; outline:none; } .lbl { font-size:11px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; color:#e8b84b; margin-bottom:6px; }`]
})
export class UsheringVisitorsComponent implements OnInit {
  private api = inject(VisitorService);
  private deptApi = inject(DepartmentService);
  private cgApi = inject(CellgroupService);
  private auth = inject(AuthService);

  services = SERVICES; stages = STAGES; interests = INTERESTS; steps = STEPS;
  rows: any[] = [];
  ministries: DepartmentRecord[] = [];
  private cgCache = new Map<string, CellgroupRecord[]>();
  private picks = new Map<string, { department: string; cellgroup: string; busy: boolean }>();

  search = ''; dateFilter = ''; ministryFilter = '';
  loading = true; error = ''; message = '';
  private messageTimer: any;

  formOpen = false; editing: any = null; saving = false; formError = '';
  form = blank();
  tlFor: any = null; tlBusy = false; tlError = '';
  tl = { title: STEPS[0], subtitle: '', stage: '', next: '' };

  // Same roles the server allows to register / assign visitors
  get canManage(): boolean { return ['super_admin', 'head_usher', 'usher_secretary', 'usher'].includes(this.auth.user()?.role || ''); }
  get waiting(): number { return this.rows.filter((v) => !v.department).length; }
  countWhere(key: string, value: string): number { return this.rows.filter((v) => v[key] === value).length; }

  ngOnInit(): void {
    // Visitors can be sent to any ministry except the ushering team itself
    this.deptApi.list().subscribe((d) => (this.ministries = d.filter((x) => x.portalType !== 'ushering')));
    this.load();
  }

  load(): void {
    this.loading = true; this.error = '';
    const params: Record<string, string> = {};
    if (this.search.trim()) params['search'] = this.search.trim();
    if (this.dateFilter) params['date'] = this.dateFilter;
    if (this.ministryFilter === 'none') params['unassigned'] = 'true';
    else if (this.ministryFilter) params['department'] = this.ministryFilter;
    this.api.list(params).subscribe({
      next: (list) => { this.rows = list; this.loading = false; },
      error: (e) => { this.loading = false; this.error = e.error?.message || 'Could not load visitors'; }
    });
  }

  clearFilters(): void { this.search = ''; this.dateFilter = ''; this.ministryFilter = ''; this.load(); }

  // ── sending a visitor to a ministry
  pick(v: any) {
    if (!this.picks.has(v._id)) this.picks.set(v._id, { department: '', cellgroup: '', busy: false });
    return this.picks.get(v._id)!;
  }
  cellgroupsFor(deptId: string): CellgroupRecord[] { return this.cgCache.get(deptId) || []; }
  private loadCellgroups(deptId: string): void {
    if (!deptId || this.cgCache.has(deptId)) return;
    this.cgCache.set(deptId, []);
    this.cgApi.list({ department: deptId }).subscribe((l) => this.cgCache.set(deptId, l));
  }
  onPick(v: any): void { const p = this.pick(v); p.cellgroup = ''; this.loadCellgroups(p.department); }
  onFormDepartment(): void { this.form.cellgroup = ''; this.loadCellgroups(this.form.department); }

  assign(v: any): void {
    const p = this.pick(v);
    if (!p.department || p.busy) return;
    p.busy = true; this.error = '';
    this.api.assign(v._id, { department: p.department, cellgroup: p.cellgroup || undefined }).subscribe({
      next: (updated) => {
        this.flash(`${updated.name} sent to ${updated.department?.name}${updated.cellgroup?.name ? ' · ' + updated.cellgroup.name : ''}`);
        this.picks.delete(v._id);
        this.replace(updated);
        if (this.ministryFilter === 'none') this.rows = this.rows.filter((x) => x._id !== updated._id);
      },
      error: (e) => { p.busy = false; this.error = e.error?.message || 'Could not send that visitor'; }
    });
  }

  private replace(updated: any): void { this.rows = this.rows.map((x) => (x._id === updated._id ? updated : x)); }

  // ── register / edit
  openForm(v: any | null): void {
    this.editing = v; this.formError = '';
    this.form = v ? {
      ...blank(), name: v.name, contact: v.contact || '', address: v.address || '', gender: v.gender || '', age: v.age ?? '', civilStatus: v.civilStatus || '',
      date: v.date, serviceName: v.serviceName || '', invitedBy: v.invitedBy || '', firstTime: v.firstTime || 'no', visitorType: v.visitorType || 'First Time Visitor',
      churchAffiliation: v.churchAffiliation || 'None', churchName: v.churchName || '', churchCity: v.churchCity || '', pastorName: v.pastorName || '',
      prayerRequest: v.prayerRequest || '', interests: [...(v.interests || [])], needsFollowUp: v.needsFollowUp || 'yes', followUpWorker: v.followUpWorker || ''
    } : blank();
    this.formOpen = true;
  }

  toggleInterest(i: string): void {
    const list = this.form.interests;
    this.form.interests = list.includes(i) ? list.filter((x) => x !== i) : [...list, i];
  }

  save(): void {
    if (this.saving) return;
    this.saving = true; this.formError = '';
    const payload: any = { ...this.form };
    if (this.editing) { delete payload.department; delete payload.cellgroup; }
    const req = this.editing ? this.api.update(this.editing._id, payload) : this.api.create(payload);
    req.subscribe({
      next: (v) => {
        this.saving = false; this.formOpen = false;
        this.flash(this.editing ? `${v.name} updated` : `${v.name} registered${v.department ? ' and sent to ' + v.department.name : ' — waiting for a ministry'}`);
        this.load();
      },
      error: (e) => { this.saving = false; this.formError = e.error?.message || 'Could not save the visitor'; }
    });
  }

  // ── follow-up history
  openTimeline(v: any): void { this.tlFor = v; this.tl = { title: STEPS[0], subtitle: '', stage: '', next: '' }; this.tlError = ''; }
  reversed(list: any[] | undefined): any[] { return [...(list || [])].reverse(); }

  addStep(): void {
    if (!this.tlFor || this.tlBusy) return;
    this.tlBusy = true; this.tlError = '';
    this.api.addTimeline(this.tlFor._id, { title: this.tl.title, subtitle: this.tl.subtitle, stage: this.tl.stage || undefined, nextFollowUpDate: this.tl.next || undefined }).subscribe({
      next: (v) => { this.tlBusy = false; this.tlFor = v; this.replace(v); this.tl = { title: STEPS[0], subtitle: '', stage: '', next: '' }; },
      error: (e) => { this.tlBusy = false; this.tlError = e.error?.message || 'Could not save'; }
    });
  }

  clean(phone: string): string { return String(phone).replace(/[^\d+]/g, ''); }
  private flash(text: string): void { this.message = text; clearTimeout(this.messageTimer); this.messageTimer = setTimeout(() => (this.message = ''), 5000); }
}