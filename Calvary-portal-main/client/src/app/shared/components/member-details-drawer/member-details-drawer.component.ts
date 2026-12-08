import { Component, ElementRef, ViewChild, computed, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { FollowupService, FollowUpLog } from '../../../core/services/followup.service';
import { memberAttendance, initials } from '../../../core/utils/cellgroup-stats';
import { ministryText, occupationText } from '../../../core/utils/member-status';
import { StatusBadgeComponent } from '../common/status-badge.component';
import { IconComponent } from '../icon/icon.component';

// Right-hand drawer with one member's details, opened from the Members tab. Contact details only exist in the data
// for people who manage the cellgroup (the server removes them for everyone else), so nothing private leaks here.
@Component({
  selector: 'app-member-details-drawer',
  standalone: true,
  imports: [CommonModule, DatePipe, StatusBadgeComponent, IconComponent],
  template: `
    <div *ngIf="store.memberDrawer() as m" class="fixed inset-0 z-[60] print:hidden">
      <div class="absolute inset-0 bg-black/60" (click)="close()"></div>
      <aside #panel tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="md-title"
             class="absolute inset-y-0 right-0 w-full sm:w-[440px] bg-navy-card border-l border-brand-border flex flex-col shadow-2xl focus:outline-none">
        <header class="shrink-0 flex items-center justify-between px-5 h-14 border-b border-brand-border">
          <h2 class="text-white font-semibold">Member details</h2>
          <button type="button" class="icon-btn -mr-2" (click)="close()" aria-label="Close"><app-icon name="x" [size]="20"></app-icon></button>
        </header>

        <div class="flex-1 overflow-y-auto p-5 space-y-6">
          <div class="flex items-center gap-4">
            <div class="w-16 h-16 rounded-full bg-gold-btn text-navy font-bold text-xl flex items-center justify-center overflow-hidden shrink-0">
              <img *ngIf="m.photoUrl" [src]="m.photoUrl" [alt]="m.firstName + ' ' + m.lastName" class="w-full h-full object-cover" />
              <span *ngIf="!m.photoUrl">{{ ini(m) }}</span>
            </div>
            <div class="min-w-0">
              <h3 id="md-title" class="text-white text-lg font-bold leading-tight break-words">{{ m.firstName }} {{ m.middleInitial }} {{ m.lastName }}</h3>
              <p class="text-xs text-brand-muted">{{ m.memberId }}</p>
              <div class="mt-1.5"><app-status-badge [status]="m.status"></app-status-badge></div>
            </div>
          </div>

          <section>
            <h4 class="label">Personal information</h4>
            <dl class="rows">
              <div><dt>Age</dt><dd>{{ m.age ?? '—' }}</dd></div>
              <div><dt>Gender</dt><dd>{{ m.gender || '—' }}</dd></div>
              <div><dt>Location</dt><dd>{{ m.location || '—' }}</dd></div>
              <div *ngIf="occ(m)"><dt>Student / working</dt><dd>{{ occ(m) }}</dd></div>
              <div *ngIf="m.birthdate"><dt>Birthdate</dt><dd>{{ m.birthdate | date:'mediumDate' }}</dd></div>
              <div *ngIf="m.contact"><dt>Contact</dt><dd>{{ m.contact }}</dd></div>
              <div *ngIf="m.email"><dt>Email</dt><dd class="break-all">{{ m.email }}</dd></div>
            </dl>
          </section>

          <section>
            <h4 class="label">Cellgroup & ministry</h4>
            <dl class="rows">
              <div><dt>Cellgroup</dt><dd>{{ store.report()?.cellgroup?.name }}</dd></div>
              <div><dt>Group role</dt><dd>{{ m.cgPosition || 'Member' }}</dd></div>
              <div><dt>Ministry involvement</dt><dd>{{ ministry(m) }}</dd></div>
              <div><dt>Joined</dt><dd>{{ m.dateJoined | date:'mediumDate' }}</dd></div>
              <div><dt>Baptism</dt><dd>{{ m.baptizedWater ? 'Water' : '—' }}{{ m.baptizedHolyGhost ? ' · Holy Ghost' : '' }}</dd></div>
            </dl>
          </section>

          <section>
            <h4 class="label">Attendance ({{ store.year() }})</h4>
            <ng-container *ngIf="att() as a">
              <p *ngIf="!a.held" class="text-sm text-brand-muted">No activities have been logged this year.</p>
              <ng-container *ngIf="a.held">
                <div class="flex items-baseline gap-3">
                  <p class="text-2xl font-bold text-white">{{ a.pct !== null ? a.pct + '%' : '—' }}</p>
                  <p class="text-xs text-brand-muted">{{ a.present }} present · {{ a.absent }} absent of {{ a.held }} logged
                    <span *ngIf="a.pct === null"> — percentage needs 3+ activities and an expected member</span></p>
                </div>
                <ul class="mt-3 divide-y divide-brand-border border border-brand-border rounded-lg max-h-48 overflow-y-auto">
                  <li *ngFor="let r of a.rows" class="flex items-center justify-between px-3 py-2 text-sm">
                    <span class="text-brand-text">{{ r.date | date:'MMM d' }} · <span class="text-brand-muted">{{ r.label }}</span></span>
                    <span [class]="r.present ? 'text-brand-green' : 'text-brand-error'">{{ r.present ? 'Present' : 'Absent' }}</span>
                  </li>
                </ul>
                <p class="text-[11px] text-brand-muted mt-2">Based on the activity log: a member not listed as absent counts as present.</p>
              </ng-container>
            </ng-container>
          </section>

          <section *ngIf="store.canEdit()">
            <h4 class="label">Follow-up</h4>
            <p *ngIf="m.status === 'needs_followup'" class="text-sm text-gold-light mb-2">Marked as needing follow-up.</p>
            <p *ngIf="logsLoading()" class="text-sm text-brand-muted">Loading…</p>
            <p *ngIf="!logsLoading() && !logs().length" class="text-sm text-brand-muted">No follow-up contacts logged.</p>
            <ul *ngIf="logs().length" class="space-y-2">
              <li *ngFor="let l of logs().slice(0, 5)" class="text-sm bg-navy-input rounded-lg p-3">
                <p class="text-white">{{ l.method }} <span class="text-brand-muted text-xs">· {{ l.createdAt | date:'mediumDate' }}</span></p>
                <p *ngIf="l.note" class="text-brand-muted text-xs mt-0.5">{{ l.note }}</p>
              </li>
            </ul>
          </section>
        </div>

        <footer *ngIf="store.canEdit()" class="shrink-0 p-4 border-t border-brand-border pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button type="button" (click)="edit(m)" class="w-full min-h-[44px] rounded-xl font-bold text-sm text-navy bg-gold-btn focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Edit Member
          </button>
        </footer>
      </aside>
    </div>
  `,
  styles: [`
    .label { font-size: 11px; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; color: #e8b84b; margin-bottom: .5rem; }
    .rows > div { display:flex; justify-content:space-between; gap:1rem; padding:.45rem 0; border-bottom:1px solid rgba(255,255,255,.06); font-size:.875rem; }
    .rows dt { color:#6b7f99; } .rows dd { color:#e0e8f5; text-align:right; }
  `]
})
export class MemberDetailsDrawerComponent {
  store = inject(CellgroupWorkspaceStore);
  private followups = inject(FollowupService);
  @ViewChild('panel') panel?: ElementRef<HTMLElement>;

  logs = signal<FollowUpLog[]>([]);
  logsLoading = signal(false);
  att = computed(() => { const m = this.store.memberDrawer(); return m ? memberAttendance(m, this.store.activities()) : null; });

  ini = (m: { firstName: string; lastName: string }) => initials(`${m.firstName} ${m.lastName}`);
  occ = occupationText;
  ministry = ministryText;

  constructor() {
    effect(() => {
      const m = this.store.memberDrawer();
      untracked(() => {
        this.logs.set([]);
        if (!m) return;
        setTimeout(() => this.panel?.nativeElement.focus(), 0);
        if (!this.store.canEdit()) return;
        this.logsLoading.set(true);
        this.followups.logs(m._id).subscribe({ next: (l) => { this.logs.set(l); this.logsLoading.set(false); }, error: () => this.logsLoading.set(false) });
      });
    }, { allowSignalWrites: true });
  }

  close(): void { this.store.memberDrawer.set(null); }
  edit(m: any): void { this.close(); this.store.openMember(m); }
}
