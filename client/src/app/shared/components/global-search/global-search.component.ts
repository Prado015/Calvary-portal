import { Component, ElementRef, HostListener, Input, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap, map } from 'rxjs/operators';
import { MemberService } from '../../../core/services/member.service';
import { VisitorService } from '../../../core/services/visitor.service';
import { CellgroupService, CellgroupRecord } from '../../../core/services/cellgroup.service';
import { IconComponent } from '../icon/icon.component';

interface Hit { group: string; label: string; sub: string; link: any[]; query?: Record<string, string>; icon: string; }
const PAGES = [
  { label: 'Dashboard', path: '' }, { label: 'Members', path: 'members' }, { label: 'Visitors', path: 'visitors' }, { label: 'Cellgroups', path: 'cellgroups' },
  { label: 'Attendance', path: 'attendance' }, { label: 'Follow-up Center', path: 'followup' }, { label: 'Reports', path: 'reports' }, { label: 'Settings', path: 'settings' }
];

// Top-bar search (press Ctrl+K / ⌘K). It asks the same API endpoints the pages use, scoped to this department,
// so a person can only ever find what their account is already allowed to see.
@Component({
  selector: 'app-global-search',
  host: { class: 'block w-full max-w-xl' },
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="relative w-full max-w-xl" role="search">
      <label class="sr-only" for="gs-input">Search members, visitors, cellgroups or pages</label>
      <app-icon name="search" [size]="16" extraClass="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-muted pointer-events-none"></app-icon>
      <input #box id="gs-input" type="search" autocomplete="off" [ngModel]="q" (ngModelChange)="onType($event)" (focus)="open.set(true)" (keydown)="onKey($event)"
             placeholder="Search members, visitors, cellgroups…" role="combobox" aria-autocomplete="list" [attr.aria-expanded]="open() && !!q" aria-controls="gs-list"
             class="w-full bg-navy-card/80 border border-brand-border rounded-xl text-sm min-h-[40px] pl-10 pr-16 text-brand-text placeholder:text-brand-muted outline-none focus:border-gold/60 focus-visible:ring-2 focus-visible:ring-gold-light/50" />
      <kbd class="hidden md:inline absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-brand-muted border border-brand-border rounded px-1.5 py-0.5 pointer-events-none">Ctrl K</kbd>

      <div *ngIf="open() && q.trim().length >= 2" id="gs-list" role="listbox" class="absolute left-0 right-0 top-full mt-2 z-50 bg-navy-card border border-brand-border rounded-xl shadow-2xl max-h-[70vh] overflow-y-auto">
        <p *ngIf="loading()" class="px-4 py-3 text-sm text-brand-muted">Searching…</p>
        <p *ngIf="!loading() && !hits().length" class="px-4 py-3 text-sm text-brand-muted">No results for “{{ q }}”.</p>
        <ng-container *ngFor="let h of hits(); let i = index">
          <p *ngIf="i === 0 || hits()[i - 1].group !== h.group" class="px-4 pt-3 pb-1 text-[10px] font-semibold tracking-widest uppercase text-gold-light">{{ h.group }}</p>
          <button type="button" role="option" [attr.aria-selected]="i === active()" (click)="go(h)" (mouseenter)="active.set(i)"
                  class="w-full flex items-center gap-3 px-4 min-h-[44px] text-left text-sm" [ngClass]="i === active() ? 'bg-navy-input' : ''">
            <app-icon [name]="h.icon" [size]="16" extraClass="text-brand-muted shrink-0"></app-icon>
            <span class="min-w-0"><span class="block text-white truncate">{{ h.label }}</span><span *ngIf="h.sub" class="block text-xs text-brand-muted truncate">{{ h.sub }}</span></span>
          </button>
        </ng-container>
      </div>
    </div>
  `
})
export class GlobalSearchComponent {
  @Input() slug = '';
  @Input() departmentId = '';
  @ViewChild('box') box?: ElementRef<HTMLInputElement>;

  private router = inject(Router);
  private members = inject(MemberService);
  private visitors = inject(VisitorService);
  private cellgroupApi = inject(CellgroupService);
  private host = inject(ElementRef);

  q = '';
  open = signal(false);
  loading = signal(false);
  hits = signal<Hit[]>([]);
  active = signal(0);
  private typed = new Subject<string>();
  private cellgroups: CellgroupRecord[] | null = null;

  constructor() {
    this.typed.pipe(
      map((v) => v.trim()), debounceTime(250), distinctUntilChanged(),
      switchMap((term) => {
        if (term.length < 2) { this.loading.set(false); return of<Hit[]>([]); }
        this.loading.set(true);
        const dept: Record<string, string> = this.departmentId ? { department: this.departmentId } : {};
        const pages: Hit[] = PAGES.filter((p) => p.label.toLowerCase().includes(term.toLowerCase())).map((p) => ({ group: 'Pages', label: p.label, sub: '', icon: 'arrow-right', link: p.path ? ['/portal', this.slug, p.path] : ['/portal', this.slug] }));
        return forkJoin({
          m: this.members.list({ ...dept, search: term, limit: '5' }).pipe(catchError(() => of({ data: [] as any[] }))),
          v: this.visitors.list({ ...dept, search: term }).pipe(catchError(() => of([] as any[]))),
          c: this.loadCellgroups()
        }).pipe(map(({ m, v, c }) => [
          ...m.data.slice(0, 5).map((x: any): Hit => ({ group: 'Members', label: `${x.firstName} ${x.lastName}`, sub: x.memberId || '', icon: 'user', link: ['/portal', this.slug, 'members'], query: { search: `${x.firstName} ${x.lastName}` } })),
          ...(v as any[]).slice(0, 4).map((x: any): Hit => ({ group: 'Visitors', label: x.name, sub: x.date || '', icon: 'user-plus', link: ['/portal', this.slug, 'visitors'] })),
          ...c.filter((x) => x.name.toLowerCase().includes(term.toLowerCase())).slice(0, 4).map((x): Hit => ({ group: 'Cellgroups', label: x.name, sub: '', icon: 'users-round', link: ['/portal', this.slug, 'cellgroups', x._id] })),
          ...pages
        ]));
      })
    ).subscribe((h) => { this.hits.set(h); this.active.set(0); this.loading.set(false); });
  }

  private loadCellgroups() {
    if (this.cellgroups) return of(this.cellgroups);
    const params: Record<string, string> = this.departmentId ? { department: this.departmentId } : {};
    return this.cellgroupApi.list(params).pipe(catchError(() => of([] as CellgroupRecord[])), map((l) => (this.cellgroups = l)));
  }

  onType(v: string): void { this.q = v; this.open.set(true); this.typed.next(v); }

  onKey(e: KeyboardEvent): void {
    const n = this.hits().length;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); this.active.set((this.active() + 1) % n); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); this.active.set((this.active() - 1 + n) % n); }
    else if (e.key === 'Enter' && n) { e.preventDefault(); this.go(this.hits()[this.active()]); }
    else if (e.key === 'Escape') { this.open.set(false); this.box?.nativeElement.blur(); }
  }

  go(h: Hit): void {
    this.open.set(false); this.q = ''; this.hits.set([]); this.typed.next('');
    this.router.navigate(h.link, h.query ? { queryParams: h.query } : undefined);
  }

  @HostListener('document:keydown', ['$event']) shortcut(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.box?.nativeElement.focus(); this.open.set(true); }
  }
  @HostListener('document:click', ['$event']) outside(e: MouseEvent): void { if (!this.host.nativeElement.contains(e.target)) this.open.set(false); }
}
