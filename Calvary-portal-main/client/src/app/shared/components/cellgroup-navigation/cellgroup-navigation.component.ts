import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IconComponent } from '../icon/icon.component';

export interface CellgroupTab { key: string; label: string; icon: string; path: string; }

// Horizontal tabs of the cellgroup workspace. Links are real child routes (deep-linkable, back button works),
// and the ?year= filter travels with them.
@Component({
  selector: 'app-cellgroup-navigation',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <nav class="relative border-t border-white/10 bg-[#071321]/70 backdrop-blur-sm" aria-label="Cellgroup sections">
      <ul class="flex gap-1 overflow-x-auto px-2 sm:px-4 py-2 [scrollbar-width:none]">
        <li *ngFor="let t of tabs" class="shrink-0">
          <a [routerLink]="base.concat(t.path ? [t.path] : [])" queryParamsHandling="preserve"
             routerLinkActive="!bg-gold-btn !text-navy font-semibold shadow" [routerLinkActiveOptions]="{ exact: true }"
             #rla="routerLinkActive" [attr.aria-current]="rla.isActive ? 'page' : null"
             class="flex items-center gap-2 px-4 min-h-[44px] rounded-lg text-sm text-white/85 hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light">
            <app-icon [name]="t.icon" [size]="17"></app-icon>{{ t.label }}
          </a>
        </li>
      </ul>
    </nav>
  `
})
export class CellgroupNavigationComponent {
  @Input() tabs: CellgroupTab[] = [];
  @Input() base: string[] = [];
}
