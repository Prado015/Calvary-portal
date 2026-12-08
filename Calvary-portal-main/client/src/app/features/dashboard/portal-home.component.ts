import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DepartmentStore } from '../../core/services/department-store.service';
import { PortalDashboardComponent } from './portal-dashboard.component';
import { UsheringOverviewComponent } from '../ushering/ushering-overview.component';

// The portal's home page: the ushering portal gets its own overview, ministries keep the standard dashboard.
@Component({
  selector: 'app-portal-home',
  standalone: true,
  imports: [CommonModule, PortalDashboardComponent, UsheringOverviewComponent],
  template: `
    <app-ushering-overview *ngIf="store.department()?.portalType === 'ushering'"></app-ushering-overview>
    <app-portal-dashboard *ngIf="store.department()?.portalType !== 'ushering'"></app-portal-dashboard>
  `
})
export class PortalHomeComponent {
  store = inject(DepartmentStore);
}