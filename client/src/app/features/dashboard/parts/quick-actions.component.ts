import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';

// Same destinations as before. An action the account is not allowed to use is simply not shown.
@Component({
  selector: 'app-quick-actions',
  host: { class: 'block' },
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  template: `
    <nav class="grid grid-cols-2 md:grid-cols-5 gap-3" aria-label="Quick actions">
      <a *ngFor="let a of visible(); let first = first" [routerLink]="['/portal', slug, a.path]"
         class="flex items-center justify-center gap-2.5 min-h-[48px] rounded-xl border text-sm font-semibold transition-all hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
         [ngClass]="first ? 'bg-gold-btn text-navy border-transparent shadow-md' : 'bg-navy-card/90 text-brand-text border-brand-border hover:border-gold/50'">
        <app-icon [name]="a.icon" [size]="18"></app-icon>{{ a.label }}
      </a>
    </nav>
  `
})
export class QuickActionsComponent {
  @Input() slug = '';
  @Input() canManageMembers = false;
  @Input() canAddCellgroup = false;

  private all = [
    { label: 'Add Member', path: 'members', icon: 'user-plus', need: 'members' },
    { label: 'Add Cellgroup', path: 'cellgroups', icon: 'users-round', need: 'cellgroup' },
    { label: 'View Visitors', path: 'visitors', icon: 'users', need: '' },
    { label: 'Reports', path: 'reports', icon: 'bar-chart-3', need: '' },
    { label: 'Follow-up List', path: 'followup', icon: 'clipboard-check', need: '' }
  ];
  visible() { return this.all.filter((a) => a.need === '' || (a.need === 'members' && this.canManageMembers) || (a.need === 'cellgroup' && this.canAddCellgroup)); }
}
