import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DepartmentService } from '../../core/services/department.service';

// Admin back-office shortcut: finds the Ushering Team portal and opens it
// (route data.target = 'usher-visitors', 'usher-roster', ... or '' for the overview).
@Component({
  selector: 'app-ushering-redirect',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div *ngIf="!missing" class="text-center py-20 text-brand-muted text-sm">Opening the Ushering portal…</div>
    <div *ngIf="missing" class="max-w-md mx-auto text-center py-20">
      <p class="text-white font-semibold mb-2">No Ushering Team portal yet</p>
      <p class="text-sm text-brand-muted mb-4">Create a department with portal type "Ushering team" (or run the migration), then come back here.</p>
      <a routerLink="/admin/departments" class="text-gold-light text-sm underline">Go to Departments</a>
    </div>
  `
})
export class UsheringRedirectComponent implements OnInit {
  private api = inject(DepartmentService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  missing = false;

  ngOnInit(): void {
    const target: string = this.route.snapshot.data['target'] || '';
    this.api.list().subscribe({
      next: (list) => {
        const d = list.find((x) => x.portalType === 'ushering');
        if (!d) { this.missing = true; return; }
        this.router.navigate(target ? ['/portal', d.slug, target] : ['/portal', d.slug], { replaceUrl: true });
      },
      error: () => { this.missing = true; }
    });
  }
}