import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from '../components/icon/icon.component';
import { DailyVerseCardComponent } from '../components/daily-verse/daily-verse-card.component';

export interface ShellNavItem { label: string; icon: string; path: string; }

// The ushering team's portal chrome — same look as the original ushering system:
// slim sticky top bar, 220px side nav with "Main" / "Management" sections, gold active marker.
// The page itself is projected in (<router-outlet> sits inside it in PortalLayout).
@Component({
  selector: 'app-ushering-shell',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, IconComponent, DailyVerseCardComponent],
  styles: [`
    :host { display: flex; flex-direction: column; height: 100vh; background: #0a1628; color: #d8e4f0; font-family: 'Segoe UI', Inter, sans-serif; }
    .topbar { height: 52px; flex-shrink: 0; background: rgba(10,22,40,.96); border-bottom: 1px solid rgba(255,214,0,.18); display: flex; align-items: center; padding: 0 20px; gap: 12px; position: sticky; top: 0; z-index: 200; backdrop-filter: blur(12px); }
    .logo { display: flex; align-items: center; gap: 8px; }
    .logo img { width: 30px; height: 30px; object-fit: contain; }
    .logo h1 { font-size: 14px; font-weight: 700; color: #fff; line-height: 1.15; margin: 0; }
    .logo small { display: block; font-size: 9px; color: #FFD600; letter-spacing: .8px; text-transform: uppercase; }
    .spacer { flex: 1; }
    .user { font-size: 12px; color: #5a7a9e; display: flex; align-items: center; gap: 8px; }
    .user b { color: #d8e4f0; font-weight: 600; }
    .btn-sm { padding: 5px 13px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; transition: .2s; border: none; background: transparent; }
    .btn-admin { background: rgba(255,214,0,.12); border: 1px solid rgba(255,214,0,.18); color: #FFD600; text-decoration: none; }
    .btn-admin:hover { background: rgba(255,214,0,.2); }
    .btn-logout { border: 1px solid rgba(255,255,255,.07); color: #5a7a9e; }
    .btn-logout:hover { border-color: #dc2626; color: #dc2626; }
    .hamburger { display: none; width: 34px; height: 34px; border-radius: 7px; background: #172847; border: 1px solid rgba(255,255,255,.07); color: #d8e4f0; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
    .hamburger:hover { border-color: #FFD600; color: #FFD600; }
    .shell { display: flex; flex: 1; min-height: 0; }
    .sidenav { width: 220px; flex-shrink: 0; background: #111e35; border-right: 1px solid rgba(255,255,255,.07); display: flex; flex-direction: column; padding: 16px 10px; gap: 4px; overflow-y: auto; }
    .section { font-size: 9px; color: #5a7a9e; text-transform: uppercase; letter-spacing: 1px; padding: 10px 8px 4px; }
    .nav-link { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 7px; border-left: 3px solid transparent; color: #5a7a9e; font-size: 13px; font-weight: 500; text-decoration: none; transition: .15s; }
    .nav-link:hover { background: #172847; color: #d8e4f0; }
    .nav-link.active { background: rgba(255,214,0,.12); color: #FFD600; border-left-color: #FFD600; }
    .dw-slot { margin-top: auto; padding: 14px 2px 4px; }
    .main { flex: 1; min-width: 0; overflow-y: auto; padding: 20px; }
    .backdrop { display: none; }
    @media (max-width: 860px) {
      .hamburger { display: flex; }
      .user .name, .btn-admin span, .btn-logout span { display: none; }
      .sidenav { position: fixed; left: 0; top: 52px; bottom: 0; z-index: 300; transform: translateX(-100%); transition: transform .2s; box-shadow: 0 4px 24px rgba(0,0,0,.5); }
      .sidenav.open { transform: none; }
      .backdrop.show { display: block; position: fixed; inset: 52px 0 0 0; background: rgba(0,0,0,.55); z-index: 299; }
    }
  `],
  template: `
    <header class="topbar">
      <button class="hamburger" (click)="open = !open" aria-label="Menu"><app-icon name="menu" [size]="18"></app-icon></button>
      <div class="logo">
        <img src="ush_logo.png" alt="Ushering logo" />
        <div><h1>Calvary Tabernacle</h1><small>{{ name || 'Ushering Team' }}</small></div>
      </div>
      <div class="spacer"></div>
      <div class="user">
        <app-icon name="user" [size]="15" extraClass="text-[#FFD600]"></app-icon>
        <b class="name">{{ auth.user()?.firstName }} {{ auth.user()?.lastName }}</b>
        <a *ngIf="isAdmin()" class="btn-sm btn-admin" routerLink="/admin"><span>Admin</span></a>
        <button class="btn-sm btn-logout" (click)="logout()"><span>Logout</span></button>
      </div>
    </header>

    <div class="backdrop" [class.show]="open" (click)="open = false"></div>

    <div class="shell">
      <nav class="sidenav" [class.open]="open">
        <div class="section">Main</div>
        <a *ngFor="let i of main; trackBy: byPath" class="nav-link" [routerLink]="link(i.path)" routerLinkActive="active"
           [routerLinkActiveOptions]="{ exact: i.path === '' }" (click)="open = false">
          <app-icon [name]="i.icon" [size]="16"></app-icon>{{ i.label }}
        </a>
        <div class="section" *ngIf="management.length">Management</div>
        <a *ngFor="let i of management; trackBy: byPath" class="nav-link" [routerLink]="link(i.path)" routerLinkActive="active"
           (click)="open = false">
          <app-icon [name]="i.icon" [size]="16"></app-icon>{{ i.label }}
        </a>
        <!-- Daily Word: shared card in the otherwise empty lower part of the sidebar -->
        <div class="dw-slot"><app-daily-verse-card></app-daily-verse-card></div>
      </nav>
      <main class="main"><ng-content></ng-content></main>
    </div>
  `
})
export class UsheringShellComponent {
  @Input() slug = '';
  @Input() name = '';
  @Input() main: ShellNavItem[] = [];
  @Input() management: ShellNavItem[] = [];
  open = false;

  // Keeps each menu link alive between change-detection passes instead of rebuilding it.
  byPath = (_: number, i: ShellNavItem) => i.path;

  constructor(public auth: AuthService, private router: Router) {}

  isAdmin(): boolean {
    const u = this.auth.user();
    return !!u && !u.department && ['super_admin', 'head_usher'].includes(u.role);
  }
  link(path: string): string[] { return path ? ['/portal', this.slug, path] : ['/portal', this.slug]; }
  logout(): void { this.auth.logout(); this.router.navigate(['/login']); }
}