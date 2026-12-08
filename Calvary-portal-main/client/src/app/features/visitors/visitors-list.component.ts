import { Component, OnInit, Injector, effect, inject, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentStore } from '../../core/services/department-store.service';
import { VisitorService } from '../../core/services/visitor.service';
import { CellgroupService, CellgroupRecord } from '../../core/services/cellgroup.service';
import { PageHeaderComponent } from '../../shared/components/common/page-header.component';
import { DataTableComponent, TableColumn } from '../../shared/components/tables/data-table.component';
import { ButtonComponent } from '../../shared/components/ui/button.component';

// A ministry's visitors. The ministry head sees every visitor of the ministry and assigns each one to a
// cellgroup and a leader. A cellgroup leader (account locked to one cellgroup) only sees their own group's visitors.
@Component({
  selector: 'app-visitors-list',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, DataTableComponent, ButtonComponent],
  template: `
    <app-page-header title="Visitors" [subtitle]="store.department() ? store.department()!.name + ' visitor registry' : ''">
      <div actions class="w-44"><app-button (click)="modalOpen = true">Register Visitor</app-button></div>
    </app-page-header>

    <div class="grid grid-cols-2 gap-3 mb-4 max-w-md">
      <div class="bg-navy-card border border-brand-border rounded-brand p-3">
        <p class="text-xs text-brand-muted">Waiting for a cellgroup</p>
        <p class="text-2xl font-bold text-gold-light">{{ waitingCount }}</p>
      </div>
      <div class="bg-navy-card border border-brand-border rounded-brand p-3">
        <p class="text-xs text-brand-muted">Assigned</p>
        <p class="text-2xl font-bold text-white">{{ visitors.length - waitingCount }}</p>
      </div>
    </div>

    <div class="mb-3 flex gap-2">
      <button *ngFor="let f of filters" type="button" (click)="setFilter(f.key)"
              [class]="'px-3 h-8 rounded-full text-xs border ' + (filter === f.key ? 'bg-gold/20 border-gold text-gold-light' : 'bg-navy-input border-brand-border text-brand-text')">
        {{ f.label }}
      </button>
    </div>

    <p *ngIf="notice" class="mb-3 text-sm text-gold-light">{{ notice }}</p>

    <app-data-table [columns]="columns" [rows]="shown" [loading]="loading" [actionsTemplate]="canAssign ? actionsTpl : null"
                    emptyLabel="No visitors here yet"></app-data-table>

    <ng-template #actionsTpl let-row>
      <button type="button" (click)="openAssign(row)"
              class="px-3 h-8 rounded-brand border border-gold/50 text-xs font-semibold text-gold-light hover:bg-gold/10">
        {{ row.cellgroup ? 'Reassign' : 'Assign' }}
      </button>
    </ng-template>

    <!-- Assign to a cellgroup / leader -->
    <div *ngIf="target" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" (click)="closeAssign()">
      <div class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-sm" (click)="$event.stopPropagation()">
        <h3 class="text-white font-bold mb-1">Assign {{ target.name }}</h3>
        <p class="text-xs text-brand-muted mb-4">Choose the cellgroup that will follow this visitor up, and who in it will do it.</p>

        <label class="block text-[11px] font-semibold tracking-[1.2px] uppercase text-gold-light mb-2">Cellgroup</label>
        <select [(ngModel)]="assign.cellgroup" (ngModelChange)="onCellgroupChange($event)" name="cg"
                class="w-full mb-4 bg-navy-input border border-brand-border rounded-brand text-sm py-3 px-4 text-brand-text">
          <option value="">— Not assigned —</option>
          <option *ngFor="let cg of cellgroups" [value]="cg._id">{{ cg.name }}{{ cg.leaderName ? ' — ' + cg.leaderName : '' }}</option>
        </select>

        <label class="block text-[11px] font-semibold tracking-[1.2px] uppercase text-gold-light mb-2">Leader following up</label>
        <input [(ngModel)]="assign.worker" name="worker" list="leaders" placeholder="Pick from the list or type a name"
               class="w-full mb-1 bg-navy-input border border-brand-border rounded-brand text-sm py-3 px-4 text-brand-text outline-none" />
        <datalist id="leaders"><option *ngFor="let n of leaderNames()" [value]="n"></option></datalist>
        <p class="text-[11px] text-brand-muted mb-4">The cellgroup's leader is filled in for you. Change it to an assistant leader or anyone else if needed.</p>

        <p *ngIf="error" class="mb-3 text-sm text-brand-error">{{ error }}</p>
        <div class="flex gap-3">
          <app-button variant="ghost" (click)="closeAssign()">Cancel</app-button>
          <app-button (click)="saveAssign()" [disabled]="saving">{{ saving ? 'Saving…' : 'Save' }}</app-button>
        </div>
      </div>
    </div>

    <!-- Register -->
    <div *ngIf="modalOpen" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <form (ngSubmit)="save()" class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-sm">
        <h3 class="text-white font-bold mb-4">Register Visitor</h3>
        <label class="block text-[11px] font-semibold tracking-[1.2px] uppercase text-gold-light mb-2">Full Name</label>
        <input [(ngModel)]="form.name" name="name" required class="w-full mb-4 bg-navy-input border border-brand-border rounded-brand text-sm py-3 px-4 text-brand-text outline-none" />
        <label class="block text-[11px] font-semibold tracking-[1.2px] uppercase text-gold-light mb-2">Contact Number</label>
        <input [(ngModel)]="form.contact" name="contact" class="w-full mb-4 bg-navy-input border border-brand-border rounded-brand text-sm py-3 px-4 text-brand-text outline-none" />
        <ng-container *ngIf="canAssign">
          <label class="block text-[11px] font-semibold tracking-[1.2px] uppercase text-gold-light mb-2">Assign to Cellgroup</label>
          <select [(ngModel)]="form.cellgroup" name="cellgroup" class="w-full mb-4 bg-navy-input border border-brand-border rounded-brand text-sm py-3 px-4 text-brand-text">
            <option value="">Unassigned</option>
            <option *ngFor="let cg of cellgroups" [value]="cg._id">{{ cg.name }}</option>
          </select>
        </ng-container>
        <label class="block text-[11px] font-semibold tracking-[1.2px] uppercase text-gold-light mb-2">Prayer Request (optional)</label>
        <input [(ngModel)]="form.prayerRequest" name="prayerRequest" class="w-full mb-4 bg-navy-input border border-brand-border rounded-brand text-sm py-3 px-4 text-brand-text outline-none" />
        <div class="flex gap-3">
          <app-button variant="ghost" (click)="modalOpen = false">Cancel</app-button>
          <app-button type="submit" [disabled]="saving">{{ saving ? 'Saving…' : 'Register' }}</app-button>
        </div>
      </form>
    </div>
  `
})
export class VisitorsListComponent implements OnInit {
  store = inject(DepartmentStore);
  private auth = inject(AuthService);
  private injector = inject(Injector);
  private visitorApi = inject(VisitorService);
  private cellgroupApi = inject(CellgroupService);

  visitors: any[] = [];
  shown: any[] = [];
  cellgroups: CellgroupRecord[] = [];
  loading = true;
  modalOpen = false;
  saving = false;
  error = '';
  notice = '';
  form = { name: '', contact: '', cellgroup: '', prayerRequest: '' };

  filter: 'all' | 'waiting' | 'assigned' = 'all';
  filters = [
    { key: 'all' as const, label: 'All' },
    { key: 'waiting' as const, label: 'Waiting for a cellgroup' },
    { key: 'assigned' as const, label: 'Assigned' }
  ];

  target: any = null;                       // the visitor being assigned
  assign = { cellgroup: '', worker: '' };

  // The ministry head (an account NOT locked to one cellgroup) assigns visitors. Same rule the server enforces.
  canAssign = !this.auth.user()?.cellgroup && ['super_admin', 'head_usher', 'usher_secretary'].includes(this.auth.user()?.role || '');

  get waitingCount(): number { return this.visitors.filter((v) => !v.cellgroup).length; }

  // Built once — the table must not get a new columns array on every change-detection pass.
  columns: TableColumn[] = [
    { key: 'visitorNumber', label: 'Visitor #' },
    { key: 'name', label: 'Name' },
    { key: 'cellgroup', label: 'Cellgroup', render: (v) => v.cellgroup?.name || 'Waiting' },
    { key: 'leader', label: 'Leader', render: (v) => v.followUpWorker || this.leaderOf(v) || '—' },
    { key: 'contact', label: 'Contact', render: (v) => v.contact || '—' },
    { key: 'date', label: 'Date' },
    ...(this.canAssign ? [{ key: 'actions', label: '', actions: true }] : [])
  ];

  ngOnInit(): void {
    runInInjectionContext(this.injector, () => {
      effect(() => {
        const dept = this.store.department();
        if (!dept) return;
        this.load();
        this.cellgroupApi.list({ department: dept._id }).subscribe((l) => (this.cellgroups = l.filter((c) => c.active !== false)));
      }, { allowSignalWrites: true });
    });
  }

  load(): void {
    const dept = this.store.department();
    if (!dept) return;
    this.loading = true;
    this.visitorApi.list({ department: dept._id }).subscribe({
      next: (v) => { this.visitors = v; this.applyFilter(); this.loading = false; },
      error: () => (this.loading = false)
    });
  }

  setFilter(f: 'all' | 'waiting' | 'assigned'): void { this.filter = f; this.applyFilter(); }
  private applyFilter(): void {
    this.shown = this.filter === 'waiting' ? this.visitors.filter((v) => !v.cellgroup)
      : this.filter === 'assigned' ? this.visitors.filter((v) => !!v.cellgroup) : this.visitors;
  }

  // ── assigning ──────────────────────────────────────────────
  private cellgroupById(id: string | undefined): CellgroupRecord | undefined {
    return this.cellgroups.find((c) => c._id === id);
  }
  leaderOf(v: any): string { return this.cellgroupById(v.cellgroup?._id || v.cellgroup)?.leaderName || ''; }

  leaderNames(): string[] {
    const cg = this.cellgroupById(this.assign.cellgroup);
    return cg ? [cg.leaderName, ...(cg.assistantLeaders || [])].filter((n): n is string => !!n) : [];
  }

  openAssign(v: any): void {
    this.target = v;
    this.error = '';
    this.assign = { cellgroup: v.cellgroup?._id || '', worker: v.followUpWorker || '' };
  }
  closeAssign(): void { this.target = null; this.saving = false; }

  onCellgroupChange(id: string): void {
    const previous = this.leaderNames();
    const cg = this.cellgroupById(id);
    // Pre-fill the cellgroup's leader unless a different person was already typed in.
    if (cg && (!this.assign.worker || previous.includes(this.assign.worker))) this.assign.worker = cg.leaderName || '';
    if (!cg) this.assign.worker = '';
  }

  saveAssign(): void {
    if (!this.target || this.saving) return;
    const v = this.target;
    const cg = this.cellgroupById(this.assign.cellgroup);
    const worker = this.assign.worker.trim();
    this.saving = true; this.error = '';
    this.visitorApi.update(v._id, { cellgroup: this.assign.cellgroup, followUpWorker: worker }).subscribe({
      next: () => {
        if (cg) {
          // leave a line in the visitor's follow-up history (best effort)
          this.visitorApi.addTimeline(v._id, { title: `Assigned to ${cg.name}`, subtitle: worker ? `Follow-up by ${worker}` : '' }).subscribe({ error: () => {} });
        }
        this.notice = cg ? `${v.name} assigned to ${cg.name}${worker ? ' — ' + worker : ''}.` : `${v.name} is waiting for a cellgroup again.`;
        this.closeAssign();
        this.load();
      },
      error: (e) => { this.error = e.error?.message || 'Could not assign this visitor'; this.saving = false; }
    });
  }

  // ── register ───────────────────────────────────────────────
  save(): void {
    const dept = this.store.department();
    if (!dept) return;
    this.saving = true;
    const payload: any = { ...this.form, department: dept._id };
    if (!payload.cellgroup) delete payload.cellgroup;
    this.visitorApi.create(payload).subscribe({
      next: () => {
        this.saving = false;
        this.modalOpen = false;
        this.form = { name: '', contact: '', cellgroup: '', prayerRequest: '' };
        this.load();
      },
      error: () => (this.saving = false)
    });
  }
}