import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MemberStats } from '../../../core/services/member.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface Card { key: string; label: string; icon: string; tone: string; value: number | null; path: string; query?: Record<string, string>; hint: string; }

// The six headline numbers. Every figure comes from the live API (no invented growth rates), and each card opens
// the matching page already filtered.
@Component({
  selector: 'app-dashboard-stats',
  host: { class: 'block' },
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  template: `
    <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3" role="list" aria-label="Key numbers">
      <ng-container *ngFor="let c of cards()">
        <div *ngIf="loading" class="h-[84px] rounded-2xl bg-navy-card/70 border border-brand-border animate-pulse" role="listitem" aria-hidden="true"></div>
        <a *ngIf="!loading" role="listitem" [routerLink]="['/portal', slug, c.path]" [queryParams]="c.query || null" [attr.aria-label]="c.label + ': ' + (c.value ?? 'unavailable') + '. ' + c.hint"
           class="group flex items-center gap-3 rounded-2xl border border-brand-border bg-navy-card/90 px-3.5 min-h-[84px] transition-all hover:-translate-y-0.5 hover:border-gold/50 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light">
          <span class="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-white" [ngClass]="c.tone"><app-icon [name]="c.icon" [size]="20"></app-icon></span>
          <span class="min-w-0">
            <span class="block text-xs text-brand-muted truncate">{{ c.label }}</span>
            <span class="block text-2xl font-bold text-white leading-tight">{{ c.value === null ? '—' : c.value }}</span>
          </span>
        </a>
      </ng-container>
    </div>
    <p *ngIf="!loading && failed" class="text-xs text-brand-error mt-2" role="alert">Some figures could not be loaded. Refresh the page to try again.</p>
  `
})
export class DashboardStatsComponent {
  @Input() slug = '';
  @Input() stats: MemberStats | null = null;
  @Input() visitorsToday: number | null = null;
  @Input() cellgroups: number | null = null;
  @Input() loading = false;

  get failed(): boolean { return !this.stats; }

  cards(): Card[] {
    const s = this.stats;
    return [
      { key: 'total', label: 'Total Members', icon: 'users', tone: 'bg-purple-500/70', value: s ? s.total : null, path: 'members', hint: 'Open the member list' },
      { key: 'active', label: 'Active Members', icon: 'user-check', tone: 'bg-brand-green/70', value: s ? s.active : null, path: 'members', query: { status: 'active' }, hint: 'Show active members' },
      { key: 'visitors', label: 'Visitors Today', icon: 'user-plus', tone: 'bg-blue-500/70', value: this.visitorsToday, path: 'visitors', hint: 'Open the visitors page' },
      { key: 'follow', label: 'Needs Follow-up', icon: 'shield-check', tone: 'bg-gold/70', value: s ? s.needsFollowup : null, path: 'followup', hint: 'Open the Follow-up Center' },
      { key: 'inactive', label: 'Inactive Members', icon: 'user-x', tone: 'bg-brand-error/70', value: s ? s.inactive : null, path: 'members', query: { status: 'inactive' }, hint: 'Show inactive members' },
      { key: 'cg', label: 'Cellgroups', icon: 'users-round', tone: 'bg-primary/70', value: this.cellgroups, path: 'cellgroups', hint: 'Open cellgroups' }
    ];
  }
}
