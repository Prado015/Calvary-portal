import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service.js';
import { UsherService } from '../../core/services/usher.service.js';
import { AttendanceSession, UsherAttendanceService, USHER_SECTIONS, USHER_SERVICES, manilaDate } from '../../core/services/usher-attendance.service.js';
import { PageHeaderComponent } from '../../shared/components/common/page-header.component.js';

// Usher check-in desk: pick an usher, service and post, then check in. Today's list shows who is in and lets you check them out.
@Component({
  selector: 'app-ushering-checkin',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <app-page-header title="Usher Check-In" [subtitle]="'Today — ' + today"></app-page-header>

    <p *ngIf="error" class="mb-3 text-sm text-brand-error">{{ error }}</p>
    <p *ngIf="notice" class="mb-3 text-sm text-gold-light">{{ notice }}</p>

    <div *ngIf="canMark" class="bg-navy-card border border-brand-border rounded-brand p-4 mb-4 max-w-4xl">
      <div class="grid gap-3 md:grid-cols-3">
        <label class="text-xs text-brand-muted">Usher
          <select [(ngModel)]="usherId" class="mt-1 w-full h-10 rounded-brand bg-navy-input border border-brand-border px-3 text-sm text-brand-text">
            <option value="">— Select usher —</option>
            <option *ngFor="let u of available" [value]="u._id">{{ u.usherCode }} — {{ u.name }}</option>
          </select>
        </label>
        <label class="text-xs text-brand-muted">Service
          <select [(ngModel)]="service" class="mt-1 w-full h-10 rounded-brand bg-navy-input border border-brand-border px-3 text-sm text-brand-text">
            <option *ngFor="let s of services" [value]="s">{{ s }}</option>
          </select>
        </label>
        <label class="text-xs text-brand-muted">Section / post
          <select [(ngModel)]="section" class="mt-1 w-full h-10 rounded-brand bg-navy-input border border-brand-border px-3 text-sm text-brand-text">
            <option *ngFor="let s of sections" [value]="s">{{ s }}</option>
          </select>
        </label>
      </div>
      <button type="button" (click)="checkIn()" [disabled]="busy || !usherId"
              class="mt-4 w-full h-11 rounded-brand bg-gold-btn text-navy font-bold disabled:opacity-50">Check in now</button>

      <div *ngIf="available.length" class="mt-4">
        <p class="text-xs text-brand-muted mb-2">Quick select</p>
        <div class="flex flex-wrap gap-2">
          <button *ngFor="let u of available" type="button" (click)="usherId = u._id"
                  [class]="'px-3 h-8 rounded-full text-xs border ' + (usherId === u._id ? 'bg-gold/20 border-gold text-gold-light' : 'bg-navy-input border-brand-border text-brand-text')">
            {{ u.name }}
          </button>
        </div>
      </div>
    </div>
    <p *ngIf="!canMark" class="mb-4 text-xs text-brand-muted">You can see who is checked in, but only the ushering team can check ushers in or out.</p>

    <div class="bg-navy-card border border-brand-border rounded-brand p-4 max-w-4xl">
      <div class="flex items-center justify-between mb-3">
        <p class="font-semibold text-white">Today's check-ins <span class="ml-2 text-xs text-gold-light">{{ present.length }} in church</span></p>
        <button type="button" (click)="load()" class="text-xs text-brand-muted hover:text-gold-light">Refresh</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="text-left text-xs uppercase text-brand-muted border-b border-brand-border">
              <th class="py-2 pr-3">Name</th><th class="pr-3">Service</th><th class="pr-3">Section</th><th class="pr-3">Time in</th><th class="pr-3">Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let s of present" class="border-b border-brand-border/50">
              <td class="py-2 pr-3 text-white">{{ s.usherName }}</td>
              <td class="pr-3 text-brand-text">{{ s.service || '—' }}</td>
              <td class="pr-3 text-brand-text">{{ s.section || '—' }}</td>
              <td class="pr-3 text-brand-text">{{ s.timeInDisplay }}<span *ngIf="s.isLate" class="ml-1 text-xs text-brand-error">late</span></td>
              <td class="pr-3">
                <span [class]="'px-2 py-0.5 rounded-full text-xs font-semibold ' + (s.status === 'checked-in' ? 'bg-[#4ade80]/15 text-[#4ade80]' : 'bg-navy-input text-brand-muted')">
                  {{ s.status === 'checked-in' ? 'Checked in' : 'Checked out' }}
                </span>
              </td>
              <td class="text-right">
                <button *ngIf="canMark && s.status === 'checked-in'" type="button" (click)="checkOut(s)" [disabled]="busy"
                        class="px-3 h-8 rounded-brand border border-brand-border text-xs text-brand-text hover:border-gold hover:text-gold-light disabled:opacity-50">Check out</button>
              </td>
            </tr>
            <tr *ngIf="!present.length"><td colspan="6" class="py-8 text-center text-brand-muted">No check-ins yet today</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class UsheringCheckinComponent implements OnInit, OnDestroy {
  private ushersApi = inject(UsherService);
  private api = inject(UsherAttendanceService);
  private auth = inject(AuthService);

  services = USHER_SERVICES;
  sections = USHER_SECTIONS;
  today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Manila' });

  activeUshers: any[] = [];
  sessions: AttendanceSession[] = [];
  usherId = '';
  service = USHER_SERVICES[0];
  section = USHER_SECTIONS[0];
  busy = false;
  error = '';
  notice = '';
  private timer: any;

  // Same roles the server allows to check ushers in and out
  get canMark(): boolean { return ['super_admin', 'head_usher', 'usher_secretary', 'usher'].includes(this.auth.user()?.role || ''); }
  get present(): AttendanceSession[] { return this.sessions.filter((s) => s.status === 'checked-in' || s.status === 'checked-out'); }
  // Active ushers who are not in right now
  get available(): any[] {
    const inNow = new Set(this.sessions.filter((s) => s.status === 'checked-in').map((s) => String(s.usherId)));
    return this.activeUshers.filter((u) => !inNow.has(String(u._id)));
  }

  ngOnInit(): void {
    this.ushersApi.list().subscribe({
      next: (list) => (this.activeUshers = list.filter((u) => u.status === 'Active')),
      error: (e) => (this.error = e.error?.message || 'Could not load the ushers')
    });
    this.load();
    this.timer = setInterval(() => !this.busy && this.load(), 15000);
  }

  ngOnDestroy(): void { clearInterval(this.timer); }

  load(): void {
    this.api.history({ date: manilaDate() }).subscribe({
      next: (s) => { this.sessions = s; },
      error: (e) => (this.error = e.error?.message || 'Could not load today\'s check-ins')
    });
  }

  checkIn(): void {
    if (!this.usherId || this.busy) return;
    this.busy = true; this.error = ''; this.notice = '';
    this.api.checkIn({ usherId: this.usherId, service: this.service, section: this.section }).subscribe({
      next: (s) => {
        this.notice = `${s.usherName} checked in at ${s.timeInDisplay}${s.isLate ? ' (late)' : ''}`;
        this.usherId = ''; this.busy = false; this.load();
      },
      error: (e) => { this.error = e.error?.message || 'Could not check in'; this.busy = false; }
    });
  }

  checkOut(s: AttendanceSession): void {
    if (this.busy) return;
    this.busy = true; this.error = ''; this.notice = '';
    this.api.checkOut(s._id).subscribe({
      next: (r) => { this.notice = `${r.usherName} checked out at ${r.timeOutDisplay}`; this.busy = false; this.load(); },
      error: (e) => { this.error = e.error?.message || 'Could not check out'; this.busy = false; }
    });
  }
}