import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { CounterService, CounterRecord, CounterType } from '../../core/services/counter.service.js';
import { AuthService } from '../../core/services/auth.service.js';
import { PageHeaderComponent } from '../../shared/components/common/page-header.component.js';

const ROWS: { type: CounterType; label: string; hint: string }[] = [
  { type: 'members', label: 'Members', hint: 'Adults who belong to the church' },
  { type: 'visitors', label: 'Visitors', hint: 'Guests visiting today' },
  { type: 'children', label: "Children", hint: "Children's ministry" }
];

// The door headcount. Tap +1 for every person who walks in; every usher's phone shows the same live total.
@Component({
  selector: 'app-ushering-counter',
  standalone: true,
  imports: [CommonModule, DatePipe, PageHeaderComponent],
  template: `
    <app-page-header title="Counter" [subtitle]="'Headcount for ' + (today | date: 'EEEE, MMMM d, y')"></app-page-header>

    <p *ngIf="error" class="mb-4 text-sm text-brand-error">{{ error }}</p>

    <div class="grid grid-cols-2 gap-3 mb-4 max-w-3xl">
      <div class="bg-navy-card border border-gold/40 rounded-brand p-4">
        <p class="text-xs text-brand-muted">Total in church</p>
        <p class="text-5xl font-bold text-white leading-tight">{{ total }}</p>
      </div>
      <div class="bg-navy-card border border-brand-border rounded-brand p-4">
        <p class="text-xs text-brand-muted">Highest today</p>
        <p class="text-5xl font-bold text-gold-light leading-tight">{{ counter?.peak ?? 0 }}</p>
      </div>
    </div>

    <div class="grid gap-3 md:grid-cols-3 max-w-3xl">
      <div *ngFor="let r of rows" class="bg-navy-card border border-brand-border rounded-brand p-4">
        <div class="flex items-baseline justify-between mb-1">
          <p class="font-semibold text-white">{{ r.label }}</p>
          <p class="text-4xl font-bold text-white">{{ counter ? counter[r.type] : 0 }}</p>
        </div>
        <p class="text-xs text-brand-muted mb-3">{{ r.hint }}</p>
        <ng-container *ngIf="canMark">
          <button type="button" (click)="add(r.type, 1)" [disabled]="busy"
                  class="w-full h-16 rounded-brand bg-gold-btn text-navy text-xl font-bold active:scale-[0.97] transition-transform disabled:opacity-60">+ 1</button>
          <div class="grid grid-cols-2 gap-2 mt-2">
            <button type="button" (click)="add(r.type, 5)" [disabled]="busy" class="h-11 rounded-brand bg-navy-input border border-brand-border text-sm font-medium text-brand-text active:scale-[0.97] transition-transform">+ 5</button>
            <button type="button" (click)="add(r.type, -1)" [disabled]="busy || !counter || counter[r.type] === 0" class="h-11 rounded-brand bg-navy-input border border-brand-border text-sm font-medium text-brand-error active:scale-[0.97] transition-transform disabled:opacity-40">− 1</button>
          </div>
        </ng-container>
      </div>
    </div>
    <p *ngIf="!canMark" class="text-xs text-brand-muted mt-4">You can view the headcount, but only the ushering team can change it.</p>
  `
})
export class UsheringCounterComponent implements OnInit, OnDestroy {
  private api = inject(CounterService);
  private auth = inject(AuthService);

  rows = ROWS;
  counter: CounterRecord | null = null;
  today = new Date();
  error = '';
  busy = false;
  private timer: any;

  // Same roles the server allows to change the headcount
  get canMark(): boolean { return ['super_admin', 'head_usher', 'usher_secretary', 'usher', 'counter_staff'].includes(this.auth.user()?.role || ''); }
  get total(): number { return this.counter ? this.counter.members + this.counter.visitors + this.counter.children : 0; }

  ngOnInit(): void {
    this.refresh();
    this.timer = setInterval(() => !this.busy && this.refresh(), 5000); // other ushers' taps show up within seconds
  }

  ngOnDestroy(): void { clearInterval(this.timer); }

  private refresh(): void {
    this.api.today().subscribe({ next: (c) => { this.counter = c; this.error = ''; }, error: (e) => (this.error = e.error?.message || 'Could not load the counter') });
  }

  add(type: CounterType, delta: number): void {
    if (!this.counter || this.busy) return;
    this.busy = true;
    try { navigator.vibrate?.(30); } catch { /* optional */ }
    this.counter = { ...this.counter, [type]: Math.max(0, this.counter[type] + delta) }; // instant feedback, then the server's real numbers
    this.api.add(type, delta).subscribe({
      next: (c) => { this.counter = c; this.busy = false; this.error = ''; },
      error: (e) => { this.busy = false; this.error = e.error?.message || 'Could not save that tap — check your connection'; this.refresh(); }
    });
  }
}