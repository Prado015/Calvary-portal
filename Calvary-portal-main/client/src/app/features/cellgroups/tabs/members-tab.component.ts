import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { MemberRecord } from '../../../core/services/member.service';
import { MEMBER_STATUSES, ministryText, occupationText, statusLabel } from '../../../core/utils/member-status';
import { downloadCsv, toCsv } from '../../../core/utils/csv';
import { initials } from '../../../core/utils/cellgroup-stats';
import { StatusBadgeComponent } from '../../../shared/components/common/status-badge.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

type SortKey = 'name' | 'age' | 'gender' | 'location' | 'status' | 'role';
interface Filter { key: string; label: string; test: (m: MemberRecord) => boolean; }

// One searchable directory instead of long side-by-side tables. Same member records, same add/edit/delete rules as before.
@Component({
  selector: 'app-members-tab',
  host: { class: 'block min-w-0' },
  standalone: true,
  imports: [CommonModule, FormsModule, StatusBadgeComponent, IconComponent],
  template: `
    <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div><h2 class="text-white font-semibold">Member Directory</h2>
          <p class="text-xs text-brand-muted">{{ filtered().length }} of {{ store.members().length }} members</p></div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="inline-flex rounded-lg border border-brand-border overflow-hidden" role="group" aria-label="View">
            <button type="button" class="px-3 min-h-[40px]" [attr.aria-pressed]="view() === 'table'" aria-label="Table view" (click)="view.set('table')" [ngClass]="view() === 'table' ? 'bg-gold/20 text-gold-light' : 'text-brand-muted'"><app-icon name="list" [size]="16"></app-icon></button>
            <button type="button" class="px-3 min-h-[40px] border-l border-brand-border" [attr.aria-pressed]="view() === 'cards'" aria-label="Card view" (click)="view.set('cards')" [ngClass]="view() === 'cards' ? 'bg-gold/20 text-gold-light' : 'text-brand-muted'"><app-icon name="layout-grid" [size]="16"></app-icon></button>
          </div>
          <button type="button" (click)="exportCsv()" class="btn-ghost"><app-icon name="download" [size]="15"></app-icon>Export</button>
          <button *ngIf="store.canEdit()" type="button" (click)="store.openMember()" class="btn-gold"><app-icon name="plus" [size]="15"></app-icon>Add Member</button>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 mb-3">
        <div class="relative flex-1 min-w-[200px]">
          <app-icon name="search" [size]="16" extraClass="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted"></app-icon>
          <label class="sr-only" for="m-search">Search members</label>
          <input id="m-search" type="search" [ngModel]="query()" (ngModelChange)="query.set($event); page.set(1)" placeholder="Search name, location or ministry…"
                 class="w-full bg-navy-input border border-brand-border rounded-lg text-sm min-h-[44px] pl-9 pr-3 text-brand-text outline-none focus:border-gold/60" />
        </div>
        <label class="sr-only" for="m-min">Ministry involvement</label>
        <select id="m-min" [ngModel]="ministry()" (ngModelChange)="ministry.set($event); page.set(1)" class="bg-navy-input border border-brand-border rounded-lg text-sm min-h-[44px] px-3 text-brand-text">
          <option value="">All ministries</option><option value="__none">No ministry involvement</option>
          <option *ngFor="let m of ministryOptions()" [value]="m">{{ m }}</option>
        </select>
      </div>

      <div class="flex gap-2 overflow-x-auto pb-2 mb-3 [scrollbar-width:thin]" role="group" aria-label="Filter members">
        <button type="button" *ngFor="let f of filters" (click)="setFilter(f.key)" [attr.aria-pressed]="filter() === f.key"
                class="shrink-0 px-3 min-h-[36px] rounded-full text-xs border transition-colors"
                [ngClass]="filter() === f.key ? 'bg-gold/20 border-gold-light text-gold-light font-semibold' : 'border-brand-border text-brand-muted hover:text-brand-text'">
          {{ f.label }} <span class="opacity-70">{{ counts()[f.key] }}</span>
        </button>
      </div>

      <p *ngIf="!store.members().length" class="text-sm text-brand-muted text-center py-10">No members are on this cellgroup's roster yet.</p>
      <p *ngIf="store.members().length && !filtered().length" class="text-sm text-brand-muted text-center py-10">No members match your search or filters.</p>

      <!-- Table -->
      <div *ngIf="view() === 'table' && filtered().length" class="overflow-x-auto -mx-4 sm:mx-0">
        <table class="w-full text-sm min-w-[760px]">
          <thead><tr class="text-brand-muted text-xs uppercase tracking-wide text-left">
            <th *ngFor="let c of cols" scope="col" class="px-3 pb-2 font-medium" [attr.aria-sort]="sortKey() === c.key ? (asc() ? 'ascending' : 'descending') : null">
              <button *ngIf="c.key" type="button" (click)="sortBy(c.key!)" class="inline-flex items-center gap-1 uppercase hover:text-brand-text">{{ c.label }}<span *ngIf="sortKey() === c.key" aria-hidden="true">{{ asc() ? '↑' : '↓' }}</span></button>
              <span *ngIf="!c.key">{{ c.label }}</span>
            </th>
            <th class="px-3 pb-2"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            <tr *ngFor="let m of pageRows()" class="border-t border-brand-border align-middle hover:bg-navy-input/40">
              <td class="px-3 py-2.5">
                <button type="button" (click)="store.openMemberDrawer(m)" class="flex items-center gap-2.5 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light rounded">
                  <span class="w-8 h-8 rounded-full bg-gold-btn text-navy text-[11px] font-bold flex items-center justify-center overflow-hidden shrink-0"><img *ngIf="m.photoUrl" [src]="m.photoUrl" alt="" class="w-full h-full object-cover" /><span *ngIf="!m.photoUrl">{{ ini(m) }}</span></span>
                  <span class="text-white group-hover:text-gold-light">{{ m.firstName }} {{ m.lastName }}</span>
                </button>
              </td>
              <td class="px-3 py-2.5">{{ m.age ?? '—' }}</td>
              <td class="px-3 py-2.5">{{ m.gender || '—' }}</td>
              <td class="px-3 py-2.5">{{ m.location || '—' }}</td>
              <td class="px-3 py-2.5"><app-status-badge [status]="m.status"></app-status-badge><p *ngIf="occ(m)" class="text-[11px] text-brand-muted mt-1">{{ occ(m) }}</p></td>
              <td class="px-3 py-2.5">{{ min(m) }}</td>
              <td class="px-3 py-2.5">{{ m.cgPosition || 'Member' }}</td>
              <td class="px-3 py-2.5 text-right whitespace-nowrap">
                <button type="button" (click)="store.openMemberDrawer(m)" class="act" [attr.aria-label]="'View ' + m.firstName + ' ' + m.lastName"><app-icon name="eye" [size]="15"></app-icon></button>
                <button *ngIf="store.canEdit()" type="button" (click)="store.openMember(m)" class="act" [attr.aria-label]="'Edit ' + m.firstName + ' ' + m.lastName"><app-icon name="pencil" [size]="15"></app-icon></button>
                <button *ngIf="store.isSystemAdmin()" type="button" (click)="store.deleteMemberTarget.set(m)" class="act hover:!text-brand-error" [attr.aria-label]="'Delete ' + m.firstName + ' ' + m.lastName"><app-icon name="trash-2" [size]="15"></app-icon></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Cards -->
      <div *ngIf="view() === 'cards' && filtered().length" class="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        <article *ngFor="let m of pageRows()" class="bg-navy-input border border-brand-border rounded-xl p-3">
          <button type="button" (click)="store.openMemberDrawer(m)" class="flex items-center gap-3 w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light rounded">
            <span class="w-11 h-11 rounded-full bg-gold-btn text-navy text-sm font-bold flex items-center justify-center overflow-hidden shrink-0"><img *ngIf="m.photoUrl" [src]="m.photoUrl" alt="" class="w-full h-full object-cover" /><span *ngIf="!m.photoUrl">{{ ini(m) }}</span></span>
            <span class="min-w-0"><span class="block text-white font-semibold truncate">{{ m.firstName }} {{ m.lastName }}</span>
              <span class="block text-xs text-brand-muted truncate">{{ m.gender || '—' }} · {{ m.age ?? '—' }} yrs · {{ m.location || 'No location' }}</span></span>
          </button>
          <div class="flex items-center justify-between mt-2.5">
            <app-status-badge [status]="m.status"></app-status-badge>
            <span class="text-[11px] text-brand-muted truncate ml-2">{{ m.cgPosition || 'Member' }} · {{ min(m) }}</span>
          </div>
          <div class="flex justify-end gap-1 mt-1 card-actions">
            <button *ngIf="store.canEdit()" type="button" (click)="store.openMember(m)" [attr.aria-label]="'Edit ' + m.firstName"><app-icon name="pencil" [size]="15"></app-icon></button>
            <button *ngIf="store.isSystemAdmin()" type="button" (click)="store.deleteMemberTarget.set(m)" [attr.aria-label]="'Delete ' + m.firstName"><app-icon name="trash-2" [size]="15"></app-icon></button>
          </div>
        </article>
      </div>

      <!-- Pagination -->
      <div *ngIf="filtered().length" class="flex flex-wrap items-center justify-between gap-3 mt-4 text-xs text-brand-muted">
        <label class="flex items-center gap-2">Rows
          <select [ngModel]="pageSize()" (ngModelChange)="pageSize.set(+$event); page.set(1)" class="bg-navy-input border border-brand-border rounded-lg min-h-[36px] px-2 text-brand-text">
            <option *ngFor="let n of [10, 25, 50]" [ngValue]="n">{{ n }}</option></select></label>
        <div class="flex items-center gap-2">
          <span>{{ from() }}–{{ to() }} of {{ filtered().length }}</span>
          <button type="button" class="pg" [disabled]="page() <= 1" (click)="page.set(page() - 1)" aria-label="Previous page"><app-icon name="chevron-left" [size]="16"></app-icon></button>
          <button type="button" class="pg" [disabled]="page() >= pages()" (click)="page.set(page() + 1)" aria-label="Next page"><app-icon name="chevron-right" [size]="16"></app-icon></button>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .btn-ghost,.btn-gold { display:inline-flex; align-items:center; gap:.4rem; min-height:40px; padding:0 .9rem; border-radius:.6rem; font-size:.8rem; font-weight:600; }
    .btn-ghost { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); color:#e0e8f5; } .btn-ghost:hover { border-color:rgba(232,184,75,.5); }
    .btn-gold { color:#0d1525; background:linear-gradient(135deg,#e8b84b,#c9922a); }
    .btn-ghost:focus-visible,.btn-gold:focus-visible,.act:focus-visible,.pg:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }
    .act { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:.5rem; color:#6b7f99; } .act:hover { color:#e8b84b; background:#0d1a2e; }
    .pg { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:.5rem; border:1px solid rgba(255,255,255,.1); color:#e0e8f5; } .pg:disabled { opacity:.35; }
  `]
})
export class MembersTabComponent {
  store = inject(CellgroupWorkspaceStore);
  ini = (m: MemberRecord) => initials(`${m.firstName} ${m.lastName}`);
  occ = occupationText; min = ministryText;

  query = signal(''); ministry = signal(''); filter = signal('all');
  view = signal<'table' | 'cards'>(typeof window !== 'undefined' && window.innerWidth < 640 ? 'cards' : 'table');
  sortKey = signal<SortKey>('name'); asc = signal(true);
  page = signal(1); pageSize = signal(10);

  cols: { label: string; key?: SortKey }[] = [
    { label: 'Name', key: 'name' }, { label: 'Age', key: 'age' }, { label: 'Gender', key: 'gender' }, { label: 'Location', key: 'location' },
    { label: 'Status', key: 'status' }, { label: 'Ministry' }, { label: 'Group role', key: 'role' }
  ];
  filters: Filter[] = [
    { key: 'all', label: 'All Members', test: () => true },
    { key: 'male', label: 'Male', test: (m) => m.gender === 'Male' },
    { key: 'female', label: 'Female', test: (m) => m.gender === 'Female' },
    { key: 'active', label: 'Active', test: (m) => m.status === 'active' },
    { key: 'inactive', label: 'Inactive', test: (m) => m.status === 'inactive' },
    { key: 'sunday_goer', label: 'Sunday goer only', test: (m) => m.status === 'sunday_goer' },
    { key: 'bible_study', label: 'Bible study', test: (m) => m.status === 'bible_study' },
    { key: 'other_church', label: 'From other church', test: (m) => m.status === 'other_church' },
    { key: 'needs_followup', label: 'Needs follow-up', test: (m) => m.status === 'needs_followup' }
  ];

  counts = computed(() => Object.fromEntries(this.filters.map((f) => [f.key, this.store.members().filter(f.test).length])) as Record<string, number>);
  ministryOptions = computed(() => [...new Set(this.store.members().flatMap((m) => m.ministries || []))].sort());

  filtered = computed(() => {
    const f = this.filters.find((x) => x.key === this.filter())!;
    const q = this.query().trim().toLowerCase(); const mn = this.ministry();
    const rows = this.store.members().filter((m) => {
      if (!f.test(m)) return false;
      if (mn === '__none' ? (m.ministries || []).length > 0 : mn && !(m.ministries || []).includes(mn)) return false;
      return !q || `${m.firstName} ${m.lastName} ${m.location || ''} ${ministryText(m)}`.toLowerCase().includes(q);
    });
    const key = this.sortKey(); const dir = this.asc() ? 1 : -1;
    const val = (m: MemberRecord): string | number => key === 'name' ? `${m.lastName} ${m.firstName}`.toLowerCase() : key === 'age' ? m.age ?? -1 : key === 'gender' ? m.gender || '' : key === 'location' ? (m.location || '').toLowerCase() : key === 'status' ? statusLabel(m.status) : m.cgPosition || '';
    return [...rows].sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * dir);
  });
  pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize())));
  pageRows = computed(() => { const p = Math.min(this.page(), this.pages()); return this.filtered().slice((p - 1) * this.pageSize(), p * this.pageSize()); });
  from = () => (Math.min(this.page(), this.pages()) - 1) * this.pageSize() + 1;
  to = () => Math.min(this.from() + this.pageSize() - 1, this.filtered().length);

  setFilter(k: string): void { this.filter.set(k); this.page.set(1); }
  sortBy(k: SortKey): void { if (this.sortKey() === k) this.asc.update((a) => !a); else { this.sortKey.set(k); this.asc.set(true); } }

  exportCsv(): void {
    const r = this.store.report(); if (!r) return;
    const rows = this.filtered().map((m) => [`${m.firstName} ${m.lastName}`, m.age ?? '', m.gender || '', m.location || '', statusLabel(m.status), occupationText(m), ministryText(m), m.cgPosition || 'Member']);
    const safe = r.cellgroup.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
    downloadCsv(`members-${safe}.csv`, toCsv(['Name', 'Age', 'Gender', 'Location', 'Status', 'Student / Working', 'Ministry', 'Group role'], rows));
  }
}
