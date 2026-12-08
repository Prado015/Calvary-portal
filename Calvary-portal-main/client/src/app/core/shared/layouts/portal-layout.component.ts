import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentStore } from '../../core/services/department-store.service';
import { AppShellComponent, ShellNavItem } from './app-shell.component';
import { UsheringShellComponent, ShellNavItem as UsheringNavItem } from './ushering-shell.component';

export interface PortalNavItem {
  key: string;
  label: string;
  icon: string;
  path: string;
  ushering?: boolean;      // only in the ushering team's portal (Departments -> Portal type = Ushering team)
  notInUshering?: boolean; // ministry-only pages, hidden in the ushering portal
}

export const PORTAL_NAV: PortalNavItem[] = [
  { key: 'dashboard',        label: 'Dashboard',        icon: 'layout-dashboard', path: '' },

  // Ushering team portal only
  { key: 'usher_checkin',    label: 'Check-In',         icon: 'user-check',       path: 'usher-checkin',    ushering: true },
  { key: 'usher_attendance', label: 'Usher Attendance', icon: 'clipboard-list',   path: 'usher-attendance', ushering: true },
  { key: 'usher_visitors',   label: 'Visitors',         icon: 'user-plus',        path: 'usher-visitors',   ushering: true },
  { key: 'usher_counter',    label: 'Counter',          icon: 'calculator',       path: 'usher-counter',    ushering: true },
  { key: 'usher_roster',     label: 'Ushers',           icon: 'users',            path: 'usher-roster',     ushering: true },
  { key: 'usher_baptism',    label: 'Baptism',          icon: 'droplet',          path: 'usher-baptism',    ushering: true },

  // Ministry portals (and, under Management, the ushering portal)
  { key: 'members',          label: 'Members',          icon: 'users',            path: 'members' },
  { key: 'visitors',         label: 'Visitors',         icon: 'user-plus',        path: 'visitors',    notInUshering: true },
  { key: 'cellgroups',       label: 'Cellgroups',       icon: 'users-round',      path: 'cellgroups' },
  { key: 'attendance',       label: 'Attendance',       icon: 'clipboard-check',  path: 'attendance' },
  { key: 'qr',               label: 'QR Check-in',      icon: 'scan-line',        path: 'qr-checkin',  notInUshering: true },
  { key: 'qrcards',          label: 'QR Cards',         icon: 'qr-code',          path: 'qr-cards',    notInUshering: true },
  { key: 'followup',         label: 'Follow-up Center', icon: 'heart-handshake',  path: 'followup' },
  { key: 'reports',          label: 'Reports',          icon: 'bar-chart-3',      path: 'reports' },
  { key: 'settings',         label: 'Settings',         icon: 'settings',         path: 'settings' }
];

// The one layout every portal renders inside.
//   Ministry portals (Youth, LM, AMM, ...) -> the responsive AppShell (phone bottom bar, tablet rail, desktop sidebar).
//   The ushering team's portal             -> the original ushering-system look (UsheringShell).
// Only :slug and the data change between portals.
@Component({
  selector: 'app-portal-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, AppShellComponent, UsheringShellComponent],
  providers: [DepartmentStore],
  template: `
    <div *ngIf="store.loading()" class="min-h-screen bg-navy text-brand-muted flex items-center justify-center text-sm">Loading portal…</div>

    <app-ushering-shell *ngIf="!store.loading() && isUshering()"
        [slug]="slug()" [name]="store.department()?.name || ''"
        [main]="usheringMain" [management]="usheringManagement">
      <router-outlet></router-outlet>
    </app-ushering-shell>

    <app-shell *ngIf="!store.loading() && !isUshering()"
      [items]="items()"
      [subtitle]="subtitle()"
      [userName]="userName()"
      [initials]="initials()"
      [showBell]="true"
      [primaryKeys]="primaryKeys"
      (logout)="logout()"></app-shell>
  `
})
export class PortalLayoutComponent implements OnInit {
  auth = inject(AuthService);
  store = inject(DepartmentStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  slug = signal('');
  primaryKeys = ['dashboard', 'members', 'attendance', 'qr'];

  isUshering = computed(() => this.store.department()?.portalType === 'ushering');

  // Ministry portals: everything except the ushering-only pages.
  items = computed<ShellNavItem[]>(() =>
    PORTAL_NAV.filter((i) => !i.ushering).map((i) => ({
      key: i.key, label: i.label, short: i.key === 'qr' ? 'Scan' : undefined, icon: i.icon,
      link: i.path ? ['/portal', this.slug(), i.path] : ['/portal', this.slug()],
      exact: i.path === ''
    }))
  );

  // Ushering portal menus. Built ONCE (not in getters) so the links are not rebuilt on every change-detection pass.
  readonly usheringMain: UsheringNavItem[] = PORTAL_NAV
    .filter((i) => i.key === 'dashboard' || i.ushering)
    .map((i) => ({ label: i.key === 'dashboard' ? 'Overview' : i.label, icon: i.icon, path: i.path }));

  readonly usheringManagement: UsheringNavItem[] = PORTAL_NAV
    .filter((i) => i.key !== 'dashboard' && !i.ushering && !i.notInUshering)
    .map((i) => ({ label: i.key === 'attendance' ? 'Member Attendance' : i.label, icon: i.icon, path: i.path }));

  subtitle = computed(() => this.store.department()?.name || this.slug());
  userName = computed(() => `${this.auth.user()?.firstName ?? ''} ${this.auth.user()?.lastName ?? ''}`.trim());
  initials = computed(() => `${this.auth.user()?.firstName?.[0] ?? ''}${this.auth.user()?.lastName?.[0] ?? ''}`.toUpperCase());

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const s = p.get('slug') || '';
      this.slug.set(s);
      if (this.slug()) this.store.load(s);
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}