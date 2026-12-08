import { Component, DestroyRef, HostListener, OnInit, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest } from 'rxjs';
import { CellgroupWorkspaceStore } from '../../core/services/cellgroup-workspace.store';
import { CellgroupHeaderComponent } from '../../shared/components/cellgroup-header/cellgroup-header.component';
import { CellgroupNavigationComponent, CellgroupTab } from '../../shared/components/cellgroup-navigation/cellgroup-navigation.component';
import { BackgroundCustomizerComponent } from '../../shared/components/background-customizer/background-customizer.component';
import { MemberDetailsDrawerComponent } from '../../shared/components/member-details-drawer/member-details-drawer.component';
import { CellgroupDialogsComponent } from './dialogs/cellgroup-dialogs.component';

const TABS: CellgroupTab[] = [
  { key: 'overview', label: 'Overview', icon: 'layout-grid', path: '' },
  { key: 'members', label: 'Members', icon: 'users', path: 'members' },
  { key: 'attendance', label: 'Attendance', icon: 'clipboard-check', path: 'attendance' },
  { key: 'activities', label: 'Activities', icon: 'calendar', path: 'activities' },
  { key: 'mtm-fund', label: 'MTM Fund', icon: 'coins', path: 'mtm-fund' },
  { key: 'reports', label: 'Reports', icon: 'file-text', path: 'reports' }
];

// One page for every cellgroup in every ministry: the header and tabs stay put while the tab content (child routes)
// changes. The selected cellgroup, ministry and year filter are shared through the store, so switching tabs never reloads.
@Component({
  selector: 'app-cellgroup-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, CellgroupHeaderComponent, CellgroupNavigationComponent, BackgroundCustomizerComponent, MemberDetailsDrawerComponent, CellgroupDialogsComponent],
  providers: [CellgroupWorkspaceStore],
  template: `
    <div *ngIf="store.loading() && !store.report()" class="space-y-4" aria-busy="true" aria-label="Loading cellgroup">
      <div class="h-56 rounded-xl bg-navy-card animate-pulse"></div>
      <div class="grid grid-cols-2 lg:grid-cols-6 gap-3"><div *ngFor="let i of [1,2,3,4,5,6]" class="h-20 rounded-brand bg-navy-card animate-pulse"></div></div>
    </div>

    <div *ngIf="!store.loading() && store.error() && !store.report()" class="text-center py-20" role="alert">
      <p class="text-brand-error text-sm mb-4">{{ store.error() }}</p>
      <button type="button" (click)="store.load()" class="px-4 min-h-[44px] rounded-lg bg-navy-card border border-brand-border text-sm hover:border-gold/50">Try again</button>
    </div>

    <ng-container *ngIf="store.report() as r">
      <app-cellgroup-header
        [name]="r.cellgroup.name" [department]="r.cellgroup.department.name" [description]="r.cellgroup.description"
        [appearance]="store.previewAppearance() || r.cellgroup.appearance"
        [backLink]="['/portal', store.slug(), 'cellgroups']" [canEdit]="store.canEdit()"
        (editClicked)="store.openEdit()" (backgroundClicked)="store.openBackground()">
        <app-cellgroup-navigation [tabs]="tabs()" [base]="['/portal', store.slug(), 'cellgroups', store.cellgroupId()]"></app-cellgroup-navigation>
      </app-cellgroup-header>

      <div class="mt-4 min-w-0"><router-outlet></router-outlet></div>

      <app-cellgroup-dialogs></app-cellgroup-dialogs>
      <app-background-customizer></app-background-customizer>
      <app-member-details-drawer></app-member-details-drawer>
    </ng-container>
  `
})
export class CellgroupShellComponent implements OnInit {
  store = inject(CellgroupWorkspaceStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  tabs = () => TABS.filter((t) => t.key !== 'mtm-fund' || this.store.canSeeFinance());

  constructor() {
    // Keep ?year= in the address bar in step with the year filter, so a refresh or a shared link opens the same year.
    effect(() => {
      const y = this.store.year();
      if (!this.store.report()) return;
      if (this.route.snapshot.queryParamMap.get('year') !== String(y)) {
        this.router.navigate([], { relativeTo: this.route, queryParams: { year: y }, queryParamsHandling: 'merge', replaceUrl: true });
      }
    });
  }

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.queryParamMap]).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(([p, q]) => {
      const year = parseInt(q.get('year') || '', 10);
      const slug = this.route.parent?.snapshot.paramMap.get('slug') || '';
      this.store.init(p.get('id') || '', slug, year >= 2000 && year <= 2100 ? year : undefined);
      if (year >= 2000 && year <= 2100 && year !== this.store.year()) this.store.setYear(year);
    });
  }

  // Escape closes whatever is on top: drawers first, then pop-ups.
  @HostListener('document:keydown.escape') onEscape(): void {
    const s = this.store;
    if (s.backgroundDrawer()) s.backgroundDrawer.set(false);
    else if (s.memberDrawer()) s.memberDrawer.set(null);
    else if (s.activityDetail()) s.activityDetail.set(null);
    else if (s.activityDialog()) s.activityDialog.set(null);
    else if (s.fundDialog()) s.fundDialog.set(null);
    else if (s.leadersDialog()) s.leadersDialog.set(false);
    else if (s.editDialog()) s.editDialog.set(false);
  }
}
