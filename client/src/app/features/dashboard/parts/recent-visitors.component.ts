import { Component, Input } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { initials } from '../../../core/utils/cellgroup-stats';

// The five newest visitors the account may already see (the API applies the same privacy scope as the Visitors page).
@Component({
  selector: 'app-recent-visitors',
  host: { class: 'block h-full' },
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink, IconComponent],
  template: `
    <section class="h-full rounded-2xl border border-brand-border bg-navy-card/90 p-4 sm:p-5" aria-labelledby="rv-h">
      <div class="flex items-center justify-between mb-3">
        <h3 id="rv-h" class="flex items-center gap-2 text-white font-semibold"><app-icon name="user-plus" [size]="19" extraClass="text-gold-light"></app-icon>Recently Added Visitors</h3>
        <a [routerLink]="['/portal', slug, 'visitors']" class="text-xs text-gold-light hover:underline flex items-center gap-1">View All Visitors<app-icon name="arrow-right" [size]="13"></app-icon></a>
      </div>
      <div *ngIf="loading" class="space-y-2" aria-busy="true"><div *ngFor="let i of [1,2,3]" class="h-14 rounded-xl bg-navy-input/60 animate-pulse"></div></div>
      <div *ngIf="!loading && !visitors.length" class="py-9 text-center rounded-xl border border-dashed border-brand-border">
        <app-icon name="user-plus" [size]="26" extraClass="mx-auto text-brand-muted"></app-icon>
        <p class="text-sm text-white mt-2">No visitors yet</p><p class="text-xs text-brand-muted mt-1">Newly registered visitors will appear here.</p>
      </div>
      <ul *ngIf="!loading && visitors.length" class="space-y-2">
        <li *ngFor="let v of visitors.slice(0, 5)">
          <a [routerLink]="['/portal', slug, 'visitors']" class="flex items-center gap-3 rounded-xl bg-navy-input/60 hover:bg-navy-input px-3 min-h-[56px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light">
            <span class="w-9 h-9 rounded-full bg-gold-btn text-navy text-xs font-bold flex items-center justify-center shrink-0">{{ ini(v.name) }}</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold text-white truncate">{{ v.name }}</span>
              <span class="block text-xs text-brand-muted truncate">{{ added(v) }} · {{ v.invitedBy ? 'Invited by ' + v.invitedBy : 'Walk-in' }}<span *ngIf="v.cellgroup?.name"> · {{ v.cellgroup.name }}</span></span>
            </span>
            <span class="hidden sm:inline text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap" [ngClass]="v.needsFollowUp === 'yes' ? 'bg-gold/15 text-gold-light' : 'bg-brand-green/15 text-brand-green'">{{ v.needsFollowUp === 'yes' ? 'Needs follow-up' : (v.discipleshipStage || 'Followed up') }}</span>
            <app-icon name="chevron-right" [size]="16" extraClass="text-brand-muted shrink-0"></app-icon>
          </a>
        </li>
      </ul>
    </section>
  `
})
export class RecentVisitorsComponent {
  @Input() slug = '';
  @Input() visitors: any[] = [];
  @Input() loading = false;
  ini = initials;
  added(v: any): string {
    const today = new Date().toISOString().slice(0, 10);
    if (v.date === today) return 'Added today';
    return 'Added ' + new Date((v.createdAt || v.date) + (v.createdAt ? '' : 'T00:00:00')).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}
