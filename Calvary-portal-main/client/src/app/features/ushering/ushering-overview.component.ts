import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { DepartmentStore } from '../../core/services/department-store.service';
import { UsherService } from '../../core/services/usher.service';
import { VisitorService } from '../../core/services/visitor.service';
import { BaptismService } from '../../core/services/baptism.service';

// Overview of the ushering portal, in the original ushering system's style (stat boxes + recent visitors).
@Component({
  selector: 'app-ushering-overview',
  standalone: true,
  imports: [CommonModule, RouterLink],
  styles: [`
    h2 { font-size: 18px; font-weight: 700; color: #fff; margin: 0 0 2px; }
    .sub { font-size: 12px; color: #5a7a9e; margin-bottom: 16px; }
    .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
    .stat { background: #172847; border: 1px solid rgba(255,255,255,.07); border-radius: 8px; padding: 14px 16px; }
    .lbl { font-size: 10px; color: #5a7a9e; text-transform: uppercase; letter-spacing: .6px; margin-bottom: 6px; }
    .val { font-size: 26px; font-weight: 700; color: #FFD600; line-height: 1.1; }
    .badge { font-size: 11px; color: #5a7a9e; margin-top: 4px; }
    .card { background: #111e35; border: 1px solid rgba(255,255,255,.07); border-radius: 10px; padding: 20px; }
    .card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .card-title { font-size: 14px; font-weight: 700; color: #d8e4f0; }
    .link { font-size: 12px; font-weight: 600; color: #FFD600; text-decoration: none; background: rgba(255,214,0,.12); border: 1px solid rgba(255,214,0,.18); padding: 5px 13px; border-radius: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; font-size: 10px; color: #5a7a9e; text-transform: uppercase; letter-spacing: .6px; padding: 8px 10px; border-bottom: 1px solid rgba(255,255,255,.07); }
    td { padding: 10px; border-bottom: 1px solid rgba(255,255,255,.05); color: #d8e4f0; }
    .pill { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 10px; }
    .inbox { background: rgba(255,214,0,.12); color: #FFD600; }
    .assigned { background: rgba(22,163,74,.15); color: #4ade80; }
    .empty { text-align: center; color: #5a7a9e; padding: 30px 0; font-size: 13px; }
    @media (max-width: 860px) { .stats { grid-template-columns: repeat(2, 1fr); } }
  `],
  template: `
    <h2>Overview</h2>
    <p class="sub">{{ store.department()?.name || 'Ushering Team' }} — church-wide visitors, ushers and baptisms</p>

    <div *ngIf="loading" class="empty">Loading…</div>

    <ng-container *ngIf="!loading">
      <div class="stats">
        <div class="stat"><div class="lbl">Total Visitors</div><div class="val">{{ visitors.length }}</div><div class="badge">{{ firstTime }} first-time</div></div>
        <div class="stat"><div class="lbl">In the Inbox</div><div class="val">{{ inbox }}</div><div class="badge">not yet sent to a ministry</div></div>
        <div class="stat"><div class="lbl">Ushers Active</div><div class="val">{{ activeUshers }}</div><div class="badge">of {{ ushers.length }} on the roster</div></div>
        <div class="stat"><div class="lbl">Baptism Records</div><div class="val">{{ baptisms.length }}</div><div class="badge">all time</div></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">Recent visitors</div>
          <a class="link" [routerLink]="['/portal', store.department()?.slug, 'usher-visitors']">View all</a>
        </div>
        <table *ngIf="recent.length">
          <thead><tr><th>No.</th><th>Name</th><th>Date</th><th>Service</th><th>Status</th></tr></thead>
          <tbody>
            <tr *ngFor="let v of recent">
              <td>{{ v.visitorNumber || '—' }}</td>
              <td>{{ v.name }}</td>
              <td>{{ v.date }}</td>
              <td>{{ v.serviceName || '—' }}</td>
              <td><span class="pill" [ngClass]="v.department ? 'assigned' : 'inbox'">{{ v.department ? 'Sent to ministry' : 'In inbox' }}</span></td>
            </tr>
          </tbody>
        </table>
        <div *ngIf="!recent.length" class="empty">No visitors yet.</div>
      </div>
    </ng-container>
  `
})
export class UsheringOverviewComponent implements OnInit {
  store = inject(DepartmentStore);
  private usherApi = inject(UsherService);
  private visitorApi = inject(VisitorService);
  private baptismApi = inject(BaptismService);

  loading = true;
  ushers: any[] = [];
  visitors: any[] = [];
  baptisms: any[] = [];

  get activeUshers(): number { return this.ushers.filter((u) => u.status === 'Active').length; }
  get firstTime(): number { return this.visitors.filter((v) => v.firstTime === 'yes').length; }
  get inbox(): number { return this.visitors.filter((v) => !v.department).length; }
  get recent(): any[] {
    return [...this.visitors]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, 8);
  }

  ngOnInit(): void {
    forkJoin({
      ushers: this.usherApi.list().pipe(catchError(() => of([] as any[]))),
           visitors: this.visitorApi.list({ limit: '1000' }).pipe(catchError(() => of([] as any[]))),
      baptisms: this.baptismApi.list().pipe(catchError(() => of([] as any[])))
    }).subscribe((r) => {
      this.ushers = r.ushers; this.visitors = r.visitors; this.baptisms = r.baptisms;
      this.loading = false;
    });
  }
}