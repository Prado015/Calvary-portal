import { unsavedChangesGuard } from './core/guards/unsaved-changes.guard';
import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { ADMIN_ROLES } from './core/services/permissions.service';

// Every feature is lazy-loaded (loadComponent) — Angular's route-level code
// splitting, so each page's JS only downloads when its route is visited.
export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) },

  // Ministry portals — Youth, LM, AMM, ... all share PortalLayout + these pages.
  {
    path: 'portal/:slug',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/layouts/portal-layout.component').then(m => m.PortalLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./features/dashboard/portal-home.component').then(m => m.PortalHomeComponent) },
      { path: 'members', loadComponent: () => import('./features/members/members-list.component').then(m => m.MembersListComponent) },
      { path: 'visitors', loadComponent: () => import('./features/visitors/visitors-list.component').then(m => m.VisitorsListComponent) },
      { path: 'usher-visitors', loadComponent: () => import('./features/ushering/ushering-visitors-list.component').then(m => m.UsheringVisitorsComponent) },
      { path: 'usher-counter', loadComponent: () => import('./features/ushering/ushering-counter.component').then(m => m.UsheringCounterComponent) },
      { path: 'usher-roster', loadComponent: () => import('./features/ushering/ushers-list.component').then(m => m.UshersListComponent) },
      { path: 'usher-baptism', loadComponent: () => import('./features/baptism/baptism-list.component').then(m => m.BaptismListComponent) },
      { path: 'cellgroups', loadComponent: () => import('./features/cellgroups/cellgroups-list.component').then(m => m.CellgroupsListComponent) },
      // One workspace for every cellgroup of every ministry: shared header + tabs, tab content as child routes.
      {
        path: 'cellgroups/:id',
        loadComponent: () => import('./features/cellgroups/cellgroup-shell.component').then(m => m.CellgroupShellComponent),
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/cellgroups/tabs/overview-tab.component').then(m => m.OverviewTabComponent) },
          { path: 'members', loadComponent: () => import('./features/cellgroups/tabs/members-tab.component').then(m => m.MembersTabComponent) },
          { path: 'attendance', loadComponent: () => import('./features/cellgroups/tabs/attendance-tab.component').then(m => m.AttendanceTabComponent) },
          { path: 'activities', loadComponent: () => import('./features/cellgroups/tabs/activities-tab.component').then(m => m.ActivitiesTabComponent) },
          { path: 'mtm-fund', loadComponent: () => import('./features/cellgroups/tabs/mtm-fund-tab.component').then(m => m.MtmFundTabComponent) },
          { path: 'reports', loadComponent: () => import('./features/cellgroups/tabs/reports-tab.component').then(m => m.ReportsTabComponent) },
          { path: '**', redirectTo: '' }
        ]
      },
      { path: 'attendance', loadComponent: () => import('./features/attendance-checker/attendance-checker.component').then(m => m.AttendanceCheckerComponent) },
      { path: 'followup', loadComponent: () => import('./features/followup/followup-center.component').then(m => m.FollowupCenterComponent) },
      { path: 'reports', loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent) },
      // Settings → Appearance & Branding (listed first so it wins over the plain 'settings' path)
      { path: 'settings/appearance', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/settings/appearance-settings.component').then(m => m.AppearanceSettingsComponent) },
      { path: 'settings', loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent) }
    ]
  },

  // Admin / Head Usher back office
  {
    path: 'admin',
    canActivate: [authGuard],
    data: { roles: ADMIN_ROLES },
    loadComponent: () => import('./shared/layouts/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./features/admin/admin-overview.component').then(m => m.AdminOverviewComponent) },
      { path: 'attendance-checker', loadComponent: () => import('./features/attendance-checker/attendance-checker.component').then(m => m.AttendanceCheckerComponent) },
      { path: 'departments', canActivate: [authGuard], data: { roles: ['super_admin'] }, loadComponent: () => import('./features/departments/departments-admin.component').then(m => m.DepartmentsAdminComponent) },
      { path: 'cellgroups', canActivate: [authGuard], data: { roles: ['super_admin', 'head_usher'] }, loadComponent: () => import('./features/cellgroups/cellgroups-admin.component').then(m => m.CellgroupsAdminComponent) },
      // The ushers roster now lives in the Ushering portal; these open it from the back office.
      { path: 'ushering', data: { target: '' }, loadComponent: () => import('./features/ushering/ushering-redirect.component').then(m => m.UsheringRedirectComponent) },
      { path: 'ushers', data: { target: 'usher-roster' }, loadComponent: () => import('./features/ushering/ushering-redirect.component').then(m => m.UsheringRedirectComponent) },
      { path: 'members', loadComponent: () => import('./features/members/members-list.component').then(m => m.MembersListComponent) },
      { path: 'baptism', loadComponent: () => import('./features/baptism/baptism-list.component').then(m => m.BaptismListComponent) },
      { path: 'services', canActivate: [authGuard], data: { roles: ['super_admin', 'head_usher'] }, loadComponent: () => import('./features/services/services-list.component').then(m => m.ServicesListComponent) },
      { path: 'users', canActivate: [authGuard], data: { roles: ['super_admin'] }, loadComponent: () => import('./features/users/users-list.component').then(m => m.UsersListComponent) },
      { path: 'reports', loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent) },
      { path: 'settings', loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent) }
    ]
  },

  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' }
];