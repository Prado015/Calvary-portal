import { Component, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MemberStats } from '../../../core/services/member.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface Slice { name: string; value: number; color: string; pct: number; dash: string; offset: number; status?: string; }
const C = 2 * Math.PI * 52; // circumference of the donut ring

// Donut of every membership status plus the Ministry Health Score. Colours are the same in every department.
@Component({
  selector: 'app-member-status',
  host: { class: 'block h-full' },
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  template: `
    <section class="h-full rounded-2xl border border-brand-border bg-navy-card/90 p-4 sm:p-5" aria-labelledby="ms-h">
      <h3 id="ms-h" class="flex items-center gap-2 text-white font-semibold mb-3"><app-icon name="users" [size]="19" extraClass="text-gold-light"></app-icon>Member Status</h3>

      <div *ngIf="loading" class="h-[210px] rounded-xl bg-navy-input/60 animate-pulse" aria-busy="true"></div>
      <p *ngIf="!loading && !stats" class="text-sm text-brand-error py-10 text-center" role="alert">Member figures could not be loaded.</p>
      <p *ngIf="!loading && stats && !stats.total" class="text-sm text-brand-muted py-10 text-center">No members yet.</p>

      <ng-container *ngIf="!loading && stats?.total">
        <div class="flex items-center gap-4">
          <div class="relative w-[124px] h-[124px] shrink-0">
            <svg viewBox="0 0 124 124" class="w-full h-full -rotate-90" role="img" [attr.aria-label]="'Member status chart, ' + stats!.total + ' members'">
              <circle cx="62" cy="62" r="52" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="16"></circle>
              <circle *ngFor="let s of slices()" cx="62" cy="62" r="52" fill="none" [attr.stroke]="s.color" stroke-width="16" [attr.stroke-dasharray]="s.dash" [attr.stroke-dashoffset]="s.offset"
                      [class.opacity-40]="hover() !== null && hover() !== s.name" class="transition-opacity cursor-default" (mouseenter)="hover.set(s.name)" (mouseleave)="hover.set(null)"><title>{{ s.name }}: {{ s.value }} ({{ s.pct }}%)</title></circle>
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span class="text-2xl font-bold text-white leading-none">{{ hovered()?.value ?? stats!.total }}</span>
              <span class="text-[10px] text-brand-muted mt-0.5">{{ hovered()?.name ?? 'Members' }}</span>
            </div>
          </div>
          <ul class="flex-1 space-y-1.5 text-xs min-w-0">
            <li *ngFor="let s of slices()" class="flex items-center justify-between gap-2" (mouseenter)="hover.set(s.name)" (mouseleave)="hover.set(null)">
              <span class="flex items-center gap-2 text-brand-text/90 min-w-0"><span class="w-2.5 h-2.5 rounded-full shrink-0" [style.background]="s.color" aria-hidden="true"></span><span class="truncate">{{ s.name }}</span></span>
              <span class="tabular-nums text-white whitespace-nowrap">{{ s.value }} <span class="text-brand-muted">({{ s.pct }}%)</span></span>
            </li>
          </ul>
        </div>
        <p *ngIf="unassigned() > 0" class="text-[11px] text-brand-muted mt-2">{{ unassigned() }} member{{ unassigned() === 1 ? ' has' : 's have' }} no status set yet, so they are shown separately instead of being left out.</p>

        <div class="mt-4 pt-4 border-t border-brand-border flex items-center gap-4">
          <div class="relative w-[64px] h-[64px] shrink-0 rounded-full" [style.background]="'conic-gradient(' + healthColor + ' ' + health + '%, rgba(255,255,255,.08) 0)'" role="img" [attr.aria-label]="'Ministry health score ' + health + ' percent, ' + healthLabel">
            <div class="absolute inset-[6px] rounded-full bg-navy-card flex items-center justify-center text-white text-sm font-bold">{{ health }}%</div>
          </div>
          <div class="min-w-0">
            <p class="text-xs text-brand-muted flex items-center gap-1">Ministry Health Score
              <button type="button" (click)="tip.set(!tip())" [attr.aria-expanded]="tip()" aria-label="How is this calculated?" class="text-brand-muted hover:text-white min-w-[24px] min-h-[24px] flex items-center justify-center"><app-icon name="info" [size]="13"></app-icon></button></p>
            <p class="font-bold text-lg leading-tight" [style.color]="healthColor"><span aria-hidden="true">{{ health >= 80 ? '● ' : health >= 60 ? '▲ ' : '▼ ' }}</span>{{ healthLabel }}</p>
            <a *ngIf="health < 80" [routerLink]="['/portal', slug, 'followup']" class="text-xs text-gold-light hover:underline">{{ health < 60 ? 'Engagement is below target. Open the follow-up list →' : 'Review members who need follow-up →' }}</a>
            <p *ngIf="health >= 80" class="text-xs text-brand-muted">Engagement is on track.</p>
          </div>
        </div>
        <p *ngIf="tip()" class="mt-3 text-[11px] leading-relaxed text-brand-text/80 bg-navy-input/70 rounded-lg p-3" role="note">
          The score is the share of the roster marked <strong>Active</strong> ({{ stats!.active }} of {{ stats!.total }}). It is an administrative engagement indicator to help the team plan follow-up — it says nothing about anyone's spiritual life.
        </p>
      </ng-container>
    </section>
  `
})
export class MemberStatusComponent {
  @Input() slug = '';
  @Input() loading = false;
  @Input() set data(v: MemberStats | null) { this.stats = v; }
  stats: MemberStats | null = null;
  hover = signal<string | null>(null);
  tip = signal(false);

  // Unchanged calculation: active ÷ total members.
  get health(): number { return this.stats?.total ? Math.round((this.stats.active / this.stats.total) * 100) : 0; }
  get healthLabel(): string { return this.health >= 80 ? 'Healthy' : this.health >= 60 ? 'Needs attention' : 'At risk'; }
  get healthColor(): string { return this.health >= 80 ? '#22c55e' : this.health >= 60 ? '#f59e0b' : '#ff4d6d'; }

  unassigned = () => { const s = this.stats; if (!s) return 0; return Math.max(0, s.total - this.counted(s)); };
  private counted(s: MemberStats): number { return s.active + (s.sundayGoer ?? 0) + (s.bibleStudy ?? 0) + s.needsFollowup + (s.otherChurch ?? 0) + s.inactive; }
  hovered = () => this.slices().find((x) => x.name === this.hover()) || null;

  slices(): Slice[] {
    const s = this.stats; if (!s || !s.total) return [];
    const raw = [
      { name: 'Active', value: s.active, color: '#22c55e' },
      { name: 'Sunday goer only', value: s.sundayGoer ?? 0, color: '#facc15' },
      { name: 'Bible study', value: s.bibleStudy ?? 0, color: '#a78bfa' },
      { name: 'Needs follow-up', value: s.needsFollowup, color: '#f59e0b' },
      { name: 'From other church', value: s.otherChurch ?? 0, color: '#3b82f6' },
      { name: 'Inactive', value: s.inactive, color: '#ff4d6d' },
      { name: 'No status set', value: this.unassigned(), color: '#64748b' }
    ].filter((r) => r.value > 0 || r.name !== 'No status set');
    let acc = 0;
    return raw.map((r) => {
      const frac = r.value / s.total; const len = frac * C;
      const out = { ...r, pct: Math.round(frac * 100), dash: `${Math.max(len - (r.value ? 1.5 : 0), 0)} ${C}`, offset: -acc };
      acc += len; return out;
    });
  }
}
