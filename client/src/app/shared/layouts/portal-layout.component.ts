import { Component, ElementRef, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentStore } from '../../core/services/department-store.service';
import { DepartmentThemeService } from '../../core/services/department-theme.service';
import { DepartmentService, DepartmentRecord } from '../../core/services/department.service';
import { PermissionsService } from '../../core/services/permissions.service';
import { ROLE_LABELS } from '../../core/services/auth.service';
import { IconComponent } from '../components/icon/icon.component';
import { UsheringShellComponent } from './ushering-shell.component';
import { PortalBackgroundComponent } from '../components/portal-background/portal-background.component';
import { GlobalSearchComponent } from '../components/global-search/global-search.component';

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
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, IconComponent, UsheringShellComponent, PortalBackgroundComponent, GlobalSearchComponent],
  // Both are scoped to this one open portal: leaving it (or switching department) drops its theme.
  providers: [DepartmentStore, DepartmentThemeService],
  template: `
    <div *ngIf="store.loading()" class="min-h-screen bg-navy text-brand-muted flex items-center justify-center text-sm">Loading portal…</div>

    <app-ushering-shell *ngIf="!store.loading() && isUshering"
        [slug]="slug" [name]="store.department()?.name || ''" [main]="usheringMain" [management]="usheringManagement">
      <router-outlet></router-outlet>
    </app-ushering-shell>

    <!-- The portal root carries this department's theme variables, so nothing leaks into another portal or the admin pages. -->
    <div *ngIf="!store.loading() && !isUshering" [ngStyle]="themeSvc.vars()" class="relative isolate min-h-[100dvh] bg-navy text-brand-text flex">
      <app-portal-background *ngIf="themeSvc.theme() as t" [theme]="t" [fixed]="true" [hidden]="t.background.scope !== 'portal' && t.background.type !== 'default'"></app-portal-background>
      <a href="#main-content" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:bg-gold-btn focus:text-navy focus:px-4 focus:py-2 focus:rounded-lg">Skip to content</a>

      <!-- Desktop / tablet sidebar: sticky, one screen tall, only the menu scrolls. -->
      <aside [class]="'print:hidden hidden md:flex relative z-10 sticky top-0 h-[100dvh] shrink-0 bg-navy-card/95 border-r border-brand-border flex-col transition-[width] duration-200 overflow-hidden ' + (collapsed ? 'w-[72px]' : 'w-64')">
        <app-portal-background *ngIf="themeSvc.theme() as t" [theme]="t" [hidden]="t.background.scope !== 'sidebar'"></app-portal-background>
        <div class="relative z-10 flex flex-col h-full min-h-0"><ng-container *ngTemplateOutlet="sidebarBody; context: { drawer: false }"></ng-container></div>
      </aside>

      <!-- Phone drawer -->
      <div class="print:hidden md:hidden fixed inset-0 z-50 transition-[visibility]" [ngClass]="mobileOpen ? 'visible' : 'invisible delay-200 pointer-events-none'" [attr.aria-hidden]="!mobileOpen">
        <div class="absolute inset-0 bg-black/60 transition-opacity duration-200" [ngClass]="mobileOpen ? 'opacity-100' : 'opacity-0'" (click)="mobileOpen = false"></div>
        <aside class="absolute inset-y-0 left-0 w-[84%] max-w-xs bg-navy-card border-r border-brand-border flex flex-col transition-transform duration-200 ease-out"
               [ngClass]="mobileOpen ? 'translate-x-0' : '-translate-x-full'" role="dialog" aria-label="Menu">
          <ng-container *ngTemplateOutlet="sidebarBody; context: { drawer: true }"></ng-container>
        </aside>
      </div>

      <div class="relative z-10 flex-1 flex flex-col min-w-0">
        <!-- Top bar -->
        <header class="print:hidden sticky top-0 z-30 h-16 shrink-0 border-b border-brand-border bg-navy/90 backdrop-blur flex items-center gap-2 sm:gap-3 px-3 sm:px-5">
          <button type="button" (click)="mobileOpen = true" class="md:hidden icon-btn" aria-label="Open menu"><app-icon name="menu" [size]="22"></app-icon></button>
          <button type="button" (click)="toggleCollapsed()" class="hidden md:inline-flex icon-btn" [attr.aria-label]="collapsed ? 'Expand the sidebar' : 'Collapse the sidebar'" [attr.aria-expanded]="!collapsed"><app-icon name="menu" [size]="20"></app-icon></button>

          <div class="flex-1 min-w-0 flex justify-center md:justify-start">
            <app-global-search [slug]="slug" [departmentId]="store.department()?._id || ''"></app-global-search>
          </div>

          <!-- Department indicator / switcher -->
          <ng-container *ngIf="store.department() as d">
            <label *ngIf="switchable.length > 1; else deptChip" class="hidden lg:flex items-center gap-2 text-xs text-brand-muted">
              <span class="sr-only">Switch department</span>
              <app-icon name="users-round" [size]="15"></app-icon>
              <select [ngModel]="slug" (ngModelChange)="switchTo($event)" class="bg-navy-card border border-brand-border rounded-lg text-xs min-h-[36px] pl-2 pr-6 text-brand-text max-w-[190px]">
                <option *ngFor="let x of switchable" [value]="x.slug">{{ x.name }}</option>
              </select>
            </label>
            <ng-template #deptChip><span class="hidden lg:inline-flex items-center gap-1.5 text-xs text-gold-light border border-gold/40 rounded-full px-3 py-1.5 whitespace-nowrap"><app-icon name="users-round" [size]="13"></app-icon>{{ d.name }}</span></ng-template>
          </ng-container>

          <!-- Notifications (there is no notification feed yet, so this says so honestly) -->
          <div class="relative">
            <button type="button" class="icon-btn" aria-label="Notifications" [attr.aria-expanded]="menu === 'bell'" (click)="toggleMenu('bell', $event)"><app-icon name="bell" [size]="19"></app-icon></button>
            <div *ngIf="menu === 'bell'" class="absolute right-0 top-full mt-2 w-64 bg-navy-card border border-brand-border rounded-xl shadow-2xl p-4 text-sm z-50" role="status">
              <p class="text-white font-medium">You're all caught up</p><p class="text-xs text-brand-muted mt-1">New notifications will appear here.</p>
            </div>
          </div>

          <!-- Profile -->
          <div class="relative">
            <button type="button" (click)="toggleMenu('user', $event)" [attr.aria-expanded]="menu === 'user'" aria-haspopup="menu" aria-label="Account menu"
                    class="flex items-center gap-2 rounded-xl pl-1 pr-2 min-h-[44px] hover:bg-navy-card focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light">
              <span class="w-9 h-9 rounded-full bg-gold-btn flex items-center justify-center text-navy text-xs font-bold">{{ auth.user()?.firstName?.[0] }}{{ auth.user()?.lastName?.[0] }}</span>
              <span class="hidden sm:block text-left leading-tight"><span class="block text-sm font-medium text-white max-w-[130px] truncate">{{ auth.user()?.firstName }} {{ auth.user()?.lastName }}</span><span class="block text-[11px] text-brand-muted">{{ roleLabel }}</span></span>
              <app-icon name="chevron-down" [size]="14" extraClass="hidden sm:block text-brand-muted"></app-icon>
            </button>
            <div *ngIf="menu === 'user'" role="menu" class="absolute right-0 top-full mt-2 w-60 bg-navy-card border border-brand-border rounded-xl shadow-2xl py-2 z-50">
              <div class="px-4 py-2 border-b border-brand-border mb-1"><p class="text-sm text-white font-medium truncate">{{ auth.user()?.firstName }} {{ auth.user()?.lastName }}</p><p class="text-xs text-brand-muted truncate">{{ auth.user()?.email }}</p></div>
              <a role="menuitem" [routerLink]="link('settings')" class="menu-item"><app-icon name="settings" [size]="16"></app-icon>Settings</a>
              <a *ngIf="canBrand" role="menuitem" [routerLink]="link('settings/appearance')" class="menu-item"><app-icon name="palette" [size]="16"></app-icon>Appearance &amp; Branding</a>
              <button role="menuitem" type="button" (click)="logout()" class="menu-item w-full text-left"><app-icon name="log-out" [size]="16"></app-icon>Log out</button>
            </div>
          </div>
        </header>

        <main id="main-content" tabindex="-1" class="flex-1 min-w-0 overflow-y-auto p-3 sm:p-6 print:p-0 focus:outline-none"><router-outlet></router-outlet></main>
      </div>
    </div>

    <!-- Shared by the desktop sidebar and the phone drawer -->
    <ng-template #sidebarBody let-drawer="drawer">
      <ng-container *ngIf="themeSvc.theme() as t">
        <div class="shrink-0 flex items-center gap-3 px-4 pt-5 pb-4 border-b border-brand-border" [class.justify-center]="!drawer && collapsed">
          <span class="w-11 h-11 shrink-0 rounded-xl overflow-hidden flex items-center justify-center bg-gold-btn text-navy font-bold text-sm">
            <img *ngIf="t.logoUrl && !logoFailed" [src]="t.logoUrl" [alt]="(store.department()?.name || '') + ' logo'" class="w-full h-full object-cover" loading="lazy" (error)="logoFailed = true" />
            <span *ngIf="!t.logoUrl || logoFailed">{{ t.initials || 'CT' }}</span>
          </span>
          <div *ngIf="drawer || !collapsed" class="leading-tight min-w-0 flex-1">
            <p class="text-[15px] font-bold text-white truncate font-display">Calvary Tabernacle</p>
            <p class="text-[10px] text-gold-light uppercase tracking-[0.14em] truncate">{{ store.department()?.name || slug }}</p>
          </div>
          <button *ngIf="drawer" type="button" class="icon-btn -mr-2" (click)="mobileOpen = false" aria-label="Close menu"><app-icon name="x" [size]="20"></app-icon></button>
        </div>

        <nav class="flex-1 min-h-0 overflow-y-auto overscroll-contain py-4 px-3 space-y-1" aria-label="Main navigation">
          <a *ngFor="let item of nav" [routerLink]="link(item.path)" #rla="routerLinkActive"
             routerLinkActive="!bg-gold-btn !text-navy font-semibold shadow-md" [routerLinkActiveOptions]="{ exact: item.path === '' }"
             [attr.aria-current]="rla.isActive ? 'page' : null" [attr.aria-label]="!drawer && collapsed ? item.label : null"
             class="group relative flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm text-brand-text/85 hover:bg-white/5 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
             [class.justify-center]="!drawer && collapsed">
            <app-icon [name]="item.icon" [size]="18"></app-icon>
            <span *ngIf="drawer || !collapsed">{{ item.label }}</span>
            <!-- tooltip when the sidebar is collapsed -->
            <span *ngIf="!drawer && collapsed" class="pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-md bg-navy-input border border-brand-border px-2.5 py-1 text-xs text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 shadow-lg" role="tooltip">{{ item.label }}</span>
          </a>
        </nav>

        <div *ngIf="drawer || !collapsed" class="shrink-0 px-5 pt-4 pb-6 text-center border-t border-brand-border pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <p class="font-display italic text-[17px] text-gold-light leading-snug">{{ t.tagline }}</p>
          <span class="block mx-auto mt-2 h-[3px] w-24 rounded-full bg-gradient-to-r from-transparent via-gold-light to-transparent"></span>
        </div>
      </ng-container>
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

  themeSvc = inject(DepartmentThemeService);
  private perms = inject(PermissionsService);
  private deptApi = inject(DepartmentService);
  private host = inject(ElementRef);

  collapsed = (() => { try { return localStorage.getItem('ct_portal_collapsed') === '1'; } catch { return false; } })();
  mobileOpen = false;
  menu: '' | 'bell' | 'user' = '';
  logoFailed = false;
  switchable: DepartmentRecord[] = [];
  slug = '';

  get roleLabel(): string { const r = this.auth.user()?.role || ''; return ROLE_LABELS[r] || r; }

  /** System administrators may restyle any department; a portal manager only their own (the server checks again). */
  get canBrand(): boolean { return this.perms.canBrandDepartment(this.auth.user(), this.store.department()?._id); }

  toggleCollapsed(): void { this.collapsed = !this.collapsed; try { localStorage.setItem('ct_portal_collapsed', this.collapsed ? '1' : '0'); } catch { /* ignore */ } }
  toggleMenu(m: 'bell' | 'user', e: Event): void { e.stopPropagation(); this.menu = this.menu === m ? '' : m; }
  switchTo(slug: string): void { if (slug && slug !== this.slug) this.router.navigate(['/portal', slug]); }

  @HostListener('document:click', ['$event']) onDocClick(e: MouseEvent): void { if (this.menu && !(e.target as HTMLElement).closest('header')) this.menu = ''; }

  constructor(public auth: AuthService, public store: DepartmentStore, private route: ActivatedRoute, private router: Router) {
    // Opening a page from the phone drawer closes it.
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => { this.mobileOpen = false; this.menu = ''; });
  }

  @HostListener('document:keydown.escape') onEscape(): void { this.mobileOpen = false; this.menu = ''; }

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      this.slug = p.get('slug') || '';
      if (this.slug) this.store.load(this.slug);
      this.logoFailed = false;
    });
    // People who can reach several ministries get a switcher (the API only returns what they may see).
    if (this.perms.isSystemAdmin(this.auth.user())) {
      this.deptApi.list().subscribe({ next: (l) => (this.switchable = l.filter((d) => d.portalType !== 'ushering')), error: () => (this.switchable = []) });
    }
  }

  link(path: string): string[] {
    return path ? ['/portal', this.slug, path] : ['/portal', this.slug];
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}