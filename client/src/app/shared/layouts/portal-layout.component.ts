import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentStore } from '../../core/services/department-store.service';
import { IconComponent } from '../components/icon/icon.component';
import { UsheringShellComponent } from './ushering-shell.component';
import { DailyVerseCardComponent } from '../components/daily-verse/daily-verse-card.component';

export const PORTAL_NAV: { key: string; label: string; icon: string; path: string; ushering?: boolean; notInUshering?: boolean }[] = [
  { key: 'dashboard',  label: 'Dashboard',        icon: 'layout-dashboard', path: '' },
  // Only in the ushering team's portal (Departments -> Portal type = Ushering team)
  { key: 'usher_visitors', label: 'Visitors',     icon: 'user-plus',        path: 'usher-visitors', ushering: true },
  { key: 'usher_counter',  label: 'Counter',      icon: 'calculator',       path: 'usher-counter',  ushering: true },
  { key: 'usher_roster',   label: 'Ushers',       icon: 'users',            path: 'usher-roster',   ushering: true },
  { key: 'usher_baptism',  label: 'Baptism',      icon: 'droplet',          path: 'usher-baptism',  ushering: true },
  { key: 'members',    label: 'Members',          icon: 'users',            path: 'members' },
  { key: 'visitors',   label: 'Visitors',         icon: 'user-plus',        path: 'visitors', notInUshering: true },
  { key: 'cellgroups', label: 'Cellgroups',       icon: 'users-round',      path: 'cellgroups' },
  { key: 'attendance', label: 'Attendance',       icon: 'clipboard-check',  path: 'attendance' },
  { key: 'followup',   label: 'Follow-up Center', icon: 'heart-handshake',  path: 'followup' },
  { key: 'reports',    label: 'Reports',          icon: 'bar-chart-3',      path: 'reports' },
  { key: 'settings',   label: 'Settings',         icon: 'settings',         path: 'settings' }
];

// The one layout every portal renders inside. Ministry portals (Youth, LM, AMM, ...) get the standard chrome;
// the ushering team's portal gets the original ushering-system look (UsheringShellComponent).
@Component({
  selector: 'app-portal-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, IconComponent, UsheringShellComponent, DailyVerseCardComponent],
  providers: [DepartmentStore],
  template: `
    <div *ngIf="store.loading()" class="min-h-screen bg-navy text-brand-muted flex items-center justify-center text-sm">Loading portal…</div>

    <app-ushering-shell *ngIf="!store.loading() && isUshering"
        [slug]="slug" [name]="store.department()?.name || ''" [main]="usheringMain" [management]="usheringManagement">
      <router-outlet></router-outlet>
    </app-ushering-shell>

    <div *ngIf="!store.loading() && !isUshering" class="min-h-[100dvh] bg-navy text-brand-text flex">

      <!-- Desktop / tablet sidebar. Sticky and exactly one screen tall, so only the menu scrolls (never the whole sidebar) and Daily Word stays at the bottom. -->
      <aside [class]="'print:hidden hidden md:flex sticky top-0 h-[100dvh] shrink-0 bg-navy-card border-r border-brand-border flex-col transition-all ' + (collapsed ? 'w-16' : 'w-60')">
        <ng-container *ngTemplateOutlet="sidebarBody; context: { drawer: false }"></ng-container>
      </aside>

      <!-- Phone drawer: the same navigation, slid in over the page -->
      <div class="print:hidden md:hidden fixed inset-0 z-50 transition-[visibility]" [ngClass]="mobileOpen ? 'visible' : 'invisible delay-200 pointer-events-none'" [attr.aria-hidden]="!mobileOpen">
        <div class="absolute inset-0 bg-black/60 transition-opacity duration-200" [ngClass]="mobileOpen ? 'opacity-100' : 'opacity-0'" (click)="mobileOpen = false"></div>
        <aside class="absolute inset-y-0 left-0 w-[84%] max-w-xs bg-navy-card border-r border-brand-border flex flex-col transition-transform duration-200 ease-out"
               [ngClass]="mobileOpen ? 'translate-x-0' : '-translate-x-full'" role="dialog" aria-label="Menu">
          <ng-container *ngTemplateOutlet="sidebarBody; context: { drawer: true }"></ng-container>
        </aside>
      </div>

      <div class="flex-1 flex flex-col min-w-0">
        <header class="print:hidden h-16 border-b border-brand-border flex items-center justify-between px-3 sm:px-6">
          <button type="button" (click)="mobileOpen = true" class="md:hidden icon-btn" aria-label="Open menu"><app-icon name="menu" [size]="22"></app-icon></button>
          <button type="button" (click)="collapsed = !collapsed" class="hidden md:inline-flex icon-btn" aria-label="Collapse or expand the sidebar"><app-icon name="menu" [size]="20"></app-icon></button>
          <div class="flex items-center gap-4">
            <app-icon name="bell" [size]="19" extraClass="text-brand-muted"></app-icon>
            <div class="flex items-center gap-2">
              <div class="w-8 h-8 rounded-full bg-gold-btn flex items-center justify-center text-navy text-xs font-bold">
                {{ auth.user()?.firstName?.[0] }}{{ auth.user()?.lastName?.[0] }}
              </div>
              <div class="text-sm leading-tight">
                <p class="font-medium max-w-[140px] truncate">{{ auth.user()?.firstName }} {{ auth.user()?.lastName }}</p>
                <button (click)="logout()" class="text-xs text-brand-muted hover:text-gold-light">Log out</button>
              </div>
            </div>
          </div>
        </header>
        <main class="flex-1 min-w-0 overflow-y-auto p-3 sm:p-6 print:p-0"><router-outlet></router-outlet></main>
      </div>
    </div>

    <!-- Shared by the desktop sidebar and the phone drawer -->
    <ng-template #sidebarBody let-drawer="drawer">
      <div class="h-16 shrink-0 flex items-center gap-3 px-4 border-b border-brand-border">
        <div class="w-8 h-8 shrink-0 rounded bg-gold-btn flex items-center justify-center text-navy font-bold text-xs">CT</div>
        <div *ngIf="drawer || !collapsed" class="leading-tight min-w-0 flex-1">
          <p class="text-sm font-bold text-white truncate">Calvary Tabernacle</p>
          <p class="text-[10px] text-gold-light uppercase tracking-wide truncate">{{ store.department()?.name || slug }}</p>
        </div>
        <button *ngIf="drawer" type="button" class="icon-btn -mr-2" (click)="mobileOpen = false" aria-label="Close menu"><app-icon name="x" [size]="20"></app-icon></button>
      </div>
      <nav class="flex-1 min-h-0 overflow-y-auto overscroll-contain py-4 px-2 space-y-1" aria-label="Main navigation">
        <a *ngFor="let item of nav"
           [routerLink]="link(item.path)"
           routerLinkActive="bg-gold/15 text-gold-light font-medium border-l-[3px] border-gold-light"
           [routerLinkActiveOptions]="{ exact: item.path === '' }"
           [attr.title]="!drawer && collapsed ? item.label : null"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-brand-muted hover:bg-navy-input hover:text-brand-text transition-colors border-l-[3px] border-transparent">
          <app-icon [name]="item.icon" [size]="17"></app-icon>
          <span *ngIf="drawer || !collapsed">{{ item.label }}</span>
        </a>
      </nav>
      <!-- Daily Word + tagline: shared by every portal. Hidden on the slim icon rail. -->
      <div *ngIf="drawer || !collapsed" class="shrink-0 p-3 border-t border-brand-border pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <app-daily-verse-card></app-daily-verse-card>
      </div>
    </ng-template>
  `
})
export class PortalLayoutComponent implements OnInit {
  get isUshering(): boolean { return this.store.department()?.portalType === 'ushering'; }

  // Built ONCE, not in getters. A new array of new objects on every change-detection pass makes the
  // side-menu links get destroyed and recreated endlessly, which freezes the page.
  // Ministry portals: everything except the ushering-only pages.
  readonly nav = PORTAL_NAV.filter((i) => !i.ushering);
  // Ushering portal: the ushering pages first (Main), everything else under Management.
  readonly usheringMain = PORTAL_NAV
    .filter((i) => i.key === 'dashboard' || i.ushering)
    .map((i) => ({ ...i, label: i.key === 'dashboard' ? 'Overview' : i.label }));
  readonly usheringManagement = PORTAL_NAV.filter((i) => i.key !== 'dashboard' && !i.ushering && !i.notInUshering);

  collapsed = false;
  mobileOpen = false;
  slug = '';

  constructor(public auth: AuthService, public store: DepartmentStore, private route: ActivatedRoute, private router: Router) {
    // Opening a page from the phone drawer closes it.
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => (this.mobileOpen = false));
  }

  @HostListener('document:keydown.escape') onEscape(): void { this.mobileOpen = false; }

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      this.slug = p.get('slug') || '';
      if (this.slug) this.store.load(this.slug);
    });
  }

  link(path: string): string[] {
    return path ? ['/portal', this.slug, path] : ['/portal', this.slug];
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}