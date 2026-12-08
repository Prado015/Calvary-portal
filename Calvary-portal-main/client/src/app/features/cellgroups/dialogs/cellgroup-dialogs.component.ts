import { Component, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Observable, concatMap, of } from 'rxjs';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { ActivityRecord, CellgroupReportService } from '../../../core/services/cellgroup-report.service';
import { CellgroupService } from '../../../core/services/cellgroup.service';
import { MemberService } from '../../../core/services/member.service';
import { MONTHS_LONG, isExpected } from '../../../core/utils/cellgroup-stats';
import { localIso } from '../../../core/utils/dates';
import { MemberFormComponent } from '../../../shared/components/modals/member-form.component';
import { ConfirmationModalComponent } from '../../../shared/components/modals/confirmation-modal.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

const FIELD = 'w-full bg-navy-input border border-brand-border rounded-brand text-sm py-3 px-4 text-brand-text outline-none focus:border-gold/60';

// Every pop-up of the cellgroup workspace lives here once, so a button on any tab (or a quick action on the Overview)
// opens the SAME form — there are no duplicate workflows. All of them reload the shared store after saving.
@Component({
  selector: 'app-cellgroup-dialogs',
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, MemberFormComponent, ConfirmationModalComponent, IconComponent],
  template: `
    <ng-container *ngIf="store.report() as r">

      <!-- Add / edit member (the existing member form) -->
      <app-member-form [open]="!!store.memberDialog()" [member]="store.memberDialog()?.member || null"
        [fixedDepartmentId]="r.cellgroup.department._id" [presetCellgroupId]="r.cellgroup._id"
        (saved)="store.memberDialog.set(null); store.reload(); store.notify('Member saved.')" (closed)="store.memberDialog.set(null)"></app-member-form>

      <!-- Activity / attendance -->
      <div *ngIf="store.activityDialog() as ad" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="act-title">
        <form (ngSubmit)="saveActivity()" class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
          <h3 id="act-title" class="text-white font-bold mb-4">{{ ad.activity ? (ad.mode === 'attendance' ? 'Edit attendance' : 'Edit activity') : (ad.mode === 'attendance' ? 'Record attendance' : 'Add activity') }}</h3>

          <div class="grid grid-cols-2 gap-3 mb-3">
            <div><label class="lbl" for="a-date">Date</label><input id="a-date" type="date" [(ngModel)]="f.date" (ngModelChange)="onDate()" name="date" required [class]="field" /></div>
            <div><label class="lbl" for="a-type">Type of activity</label>
              <select id="a-type" [(ngModel)]="f.type" name="type" [class]="field"><option *ngFor="let t of r.activityTypes" [value]="t">{{ t }}</option></select></div>
          </div>

          <div class="grid grid-cols-2 gap-3 mb-3">
            <div><label class="lbl" for="a-status">Status</label>
              <select id="a-status" [(ngModel)]="f.status" name="status" [class]="field">
                <option value="scheduled">Scheduled (upcoming)</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div>
            <div><label class="lbl" for="a-title">Title (optional)</label><input id="a-title" [(ngModel)]="f.title" name="title" maxlength="120" placeholder="e.g. Movie Night" [class]="field" /></div>
          </div>

          <button type="button" (click)="more = !more" class="text-xs text-gold-light flex items-center gap-1 mb-3" [attr.aria-expanded]="more">
            <app-icon [name]="more ? 'chevron-up' : 'chevron-down'" [size]="13"></app-icon>{{ more ? 'Hide' : 'Add' }} time, venue and description
          </button>
          <div *ngIf="more" class="grid grid-cols-2 gap-3 mb-3">
            <div><label class="lbl" for="a-time">Start time</label><input id="a-time" type="time" [(ngModel)]="f.startTime" name="startTime" [class]="field" /></div>
            <div><label class="lbl" for="a-venue">Venue</label><input id="a-venue" [(ngModel)]="f.venue" name="venue" maxlength="120" placeholder="e.g. Youth Hall" [class]="field" /></div>
            <div class="col-span-2"><label class="lbl" for="a-desc">Description</label><textarea id="a-desc" [(ngModel)]="f.description" name="description" rows="2" maxlength="1000" [class]="field"></textarea></div>
          </div>

          <ng-container *ngIf="f.status !== 'scheduled'">
            <div class="flex items-center justify-between mb-2">
              <span class="lbl !mb-0">Who was present</span>
              <span class="flex gap-3 text-[11px]">
                <button type="button" class="text-gold-light hover:underline" (click)="markAll(true)">All present</button>
                <button type="button" class="text-brand-muted hover:underline" (click)="markAll(false)">All absent</button>
              </span>
            </div>
            <div class="max-h-44 overflow-y-auto bg-navy-input border border-brand-border rounded-brand p-3 mb-2 space-y-1.5">
              <p *ngIf="!roster().length" class="text-brand-muted text-xs">No members on the roster yet.</p>
              <label *ngFor="let m of roster()" class="flex items-center gap-2 text-sm cursor-pointer min-h-[28px]">
                <input type="checkbox" class="accent-gold" [checked]="!absent.has(m._id)" (change)="togglePresent(m._id)" />
                {{ m.firstName }} {{ m.lastName }}<span *ngIf="!expected(m)" class="text-[10px] text-brand-muted">({{ m.status === 'inactive' ? 'inactive' : 'other church' }})</span>
              </label>
            </div>
            <label class="flex items-center gap-2 text-[11px] text-brand-muted mb-3 cursor-pointer"><input type="checkbox" class="accent-gold" [(ngModel)]="showInactive" name="showInactive" (ngModelChange)="suggest()" />Also list inactive / other-church members</label>

            <div class="grid grid-cols-3 gap-2 text-center mb-3" aria-live="polite">
              <div class="bg-navy-input rounded-lg py-2"><p class="text-lg font-bold text-brand-green">{{ presentCount() }}</p><p class="text-[10px] text-brand-muted uppercase">Present</p></div>
              <div class="bg-navy-input rounded-lg py-2"><p class="text-lg font-bold text-brand-error">{{ absent.size }}</p><p class="text-[10px] text-brand-muted uppercase">Absent</p></div>
              <div class="bg-navy-input rounded-lg py-2"><p class="text-lg font-bold text-white">{{ f.attendeeCount || 0 }}</p><p class="text-[10px] text-brand-muted uppercase">Attendees</p></div>
            </div>
            <label class="lbl" for="a-count">No. of attendees (include visitors)</label>
            <input id="a-count" type="number" min="0" [(ngModel)]="f.attendeeCount" (ngModelChange)="touched = true" name="attendeeCount" required [class]="field + ' mb-1'" />
            <p class="text-[11px] text-brand-muted mb-3">Suggested from the members marked present; change it if visitors joined.</p>
          </ng-container>

          <label class="lbl" for="a-rem">Remarks / assessment</label>
          <textarea id="a-rem" [(ngModel)]="f.remarks" name="remarks" rows="3" maxlength="2000" placeholder="Remarks / assessment" [class]="field + ' mb-4'"></textarea>

          <p *ngIf="error()" class="text-brand-error text-sm mb-3" role="alert">{{ error() }}</p>
          <div class="flex gap-3">
            <button type="button" class="btn-ghost" (click)="store.activityDialog.set(null)">Cancel</button>
            <button type="submit" class="btn-gold" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save' }}</button>
          </div>
        </form>
      </div>

      <!-- MTM Fund -->
      <div *ngIf="store.fundDialog()" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="fund-title">
        <form (ngSubmit)="saveFund()" class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-sm">
          <h3 id="fund-title" class="text-white font-bold mb-4">Record MTM Fund — {{ store.year() }}</h3>
          <label class="lbl" for="f-month">Month</label>
          <select id="f-month" [(ngModel)]="fund.month" (ngModelChange)="loadFund()" name="month" [class]="field + ' mb-3'">
            <option *ngFor="let n of months; let i = index" [ngValue]="i + 1">{{ n }}</option></select>
          <label class="lbl" for="f-amt">Amount (₱)</label>
          <input id="f-amt" type="number" min="0" step="0.01" [(ngModel)]="fund.amount" name="amount" placeholder="Amount" [class]="field + ' mb-3'" />
          <label class="lbl" for="f-date">Date submitted</label>
          <input id="f-date" type="date" [(ngModel)]="fund.dateSubmitted" name="dateSubmitted" [class]="field + ' mb-3'" />
          <label class="lbl" for="f-rem">Remarks</label>
          <input id="f-rem" [(ngModel)]="fund.remarks" name="remarks" maxlength="500" placeholder="Remarks" [class]="field + ' mb-1'" />
          <p class="text-[11px] mb-4" [ngClass]="fund.amount === '' && fundExists ? 'text-brand-error' : 'text-brand-muted'">
            {{ fund.amount === '' && fundExists ? 'Saving with an empty amount will remove the existing record for this month.' : 'Leave the amount empty and save to clear this month.' }}</p>
          <p *ngIf="error()" class="text-brand-error text-sm mb-3" role="alert">{{ error() }}</p>
          <div class="flex gap-3">
            <button type="button" class="btn-ghost" (click)="store.fundDialog.set(null)">Cancel</button>
            <button type="submit" class="btn-gold" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save' }}</button>
          </div>
        </form>
      </div>

      <!-- Leaders -->
      <div *ngIf="store.leadersDialog()" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="lead-title">
        <form (ngSubmit)="saveLeaders()" class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-sm">
          <h3 id="lead-title" class="text-white font-bold mb-4">Cell group leaders</h3>
          <label class="lbl" for="l-lead">Leader</label>
          <input id="l-lead" list="roster-names" [(ngModel)]="lead.leaderName" name="leaderName" [class]="field + ' mb-4'" />
          <datalist id="roster-names"><option *ngFor="let m of store.members()" [value]="m.firstName + ' ' + m.lastName"></option></datalist>
          <label class="lbl" for="l-asst">Assistant leaders (one per line)</label>
          <textarea id="l-asst" [(ngModel)]="lead.assistants" name="assistants" rows="3" [class]="field + ' mb-1'"></textarea>
          <p class="text-[11px] text-brand-muted mb-4">Tip: type a member's name exactly and their photo and contact (for managers) appear on the Overview.</p>
          <p *ngIf="error()" class="text-brand-error text-sm mb-3" role="alert">{{ error() }}</p>
          <div class="flex gap-3">
            <button type="button" class="btn-ghost" (click)="store.leadersDialog.set(false)">Cancel</button>
            <button type="submit" class="btn-gold" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save' }}</button>
          </div>
        </form>
      </div>

      <!-- Edit cellgroup -->
      <div *ngIf="store.editDialog()" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="edit-title">
        <form (ngSubmit)="saveEdit()" class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
          <h3 id="edit-title" class="text-white font-bold mb-4">Edit cellgroup</h3>
          <label class="lbl" for="e-name">Name</label>
          <input id="e-name" [(ngModel)]="edit.name" name="name" required minlength="2" maxlength="80" [disabled]="!store.isSystemAdmin()" [class]="field + ' mb-1 disabled:opacity-60'" />
          <p *ngIf="!store.isSystemAdmin()" class="text-[11px] text-brand-muted mb-3">Only a system administrator can rename a cellgroup.</p>
          <label class="lbl mt-3" for="e-desc">Description</label>
          <textarea id="e-desc" [(ngModel)]="edit.description" name="description" rows="2" maxlength="500" [class]="field + ' mb-3'"></textarea>
          <label class="lbl" for="e-motto">Group motto (optional)</label>
          <input id="e-motto" [(ngModel)]="edit.motto" name="motto" maxlength="160" placeholder="e.g. Faithful in the small things" [class]="field + ' mb-3'" />
          <label class="lbl" for="e-ref">Bible verse reference (optional)</label>
          <input id="e-ref" [(ngModel)]="edit.scriptureReference" name="scriptureReference" maxlength="60" placeholder="e.g. 1 Corinthians 4:2" [class]="field + ' mb-3'" />
          <span class="lbl">Logo (optional)</span>
          <div class="flex items-center gap-3 mb-4">
            <div class="w-14 h-14 rounded-lg border border-brand-border bg-navy-input overflow-hidden flex items-center justify-center">
              <img *ngIf="r.cellgroup.appearance.logoUrl" [src]="r.cellgroup.appearance.logoUrl" alt="Current logo" class="w-full h-full object-cover" />
              <app-icon *ngIf="!r.cellgroup.appearance.logoUrl" name="mountain" [size]="22" extraClass="text-brand-muted"></app-icon>
            </div>
            <label class="btn-ghost !w-auto px-4 cursor-pointer focus-within:ring-2 focus-within:ring-gold-light">Upload<input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="uploadLogo($event)" /></label>
            <button *ngIf="r.cellgroup.appearance.logoUrl" type="button" class="btn-ghost !w-auto px-4" (click)="removeLogo()">Remove</button>
          </div>
          <p *ngIf="error()" class="text-brand-error text-sm mb-3" role="alert">{{ error() }}</p>
          <div class="flex gap-3">
            <button type="button" class="btn-ghost" (click)="store.editDialog.set(false)">Cancel</button>
            <button type="submit" class="btn-gold" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save' }}</button>
          </div>
        </form>
      </div>

      <!-- Activity details (also the "View Members" list of absentees) -->
      <div *ngIf="store.activityDetail() as a" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="det-title">
        <div class="bg-navy-card border border-brand-border rounded-brand p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
          <div class="flex items-start justify-between gap-3 mb-3">
            <div class="min-w-0"><h3 id="det-title" class="text-white font-bold break-words">{{ a.title || a.type }}</h3>
              <p class="text-xs text-brand-muted">{{ a.date | date:'EEEE, MMMM d, y' }}{{ a.startTime ? ' · ' + a.startTime : '' }}</p></div>
            <button type="button" class="icon-btn -mr-2 -mt-2" (click)="store.activityDetail.set(null)" aria-label="Close"><app-icon name="x" [size]="20"></app-icon></button>
          </div>
          <dl class="text-sm space-y-2 mb-4">
            <div class="flex justify-between"><dt class="text-brand-muted">Type</dt><dd>{{ a.type }}</dd></div>
            <div class="flex justify-between"><dt class="text-brand-muted">Status</dt><dd class="capitalize">{{ a.status || 'completed' }}</dd></div>
            <div class="flex justify-between" *ngIf="(a.status || 'completed') === 'completed'"><dt class="text-brand-muted">Attendees</dt><dd>{{ a.attendeeCount }}</dd></div>
            <div class="flex justify-between" *ngIf="a.venue"><dt class="text-brand-muted">Venue</dt><dd>{{ a.venue }}</dd></div>
          </dl>
          <p *ngIf="a.description" class="text-sm text-brand-text mb-3">{{ a.description }}</p>
          <ng-container *ngIf="(a.status || 'completed') === 'completed'">
            <h4 class="lbl">Members absent ({{ a.absentMembers.length }})</h4>
            <p *ngIf="!a.absentMembers.length" class="text-sm text-brand-muted mb-3">Nobody was marked absent.</p>
            <ul *ngIf="a.absentMembers.length" class="mb-3 divide-y divide-brand-border border border-brand-border rounded-lg max-h-48 overflow-y-auto">
              <li *ngFor="let m of a.absentMembers" class="px-3 py-2 text-sm">{{ m.firstName }} {{ m.lastName }}</li>
            </ul>
          </ng-container>
          <h4 class="lbl" *ngIf="a.remarks">Remarks / assessment</h4>
          <p *ngIf="a.remarks" class="text-sm text-brand-muted mb-4 whitespace-pre-line">{{ a.remarks }}</p>
          <div class="flex gap-3">
            <button type="button" class="btn-ghost" (click)="store.activityDetail.set(null)">Close</button>
            <button *ngIf="store.canEdit()" type="button" class="btn-gold" (click)="editFromDetail(a)">Edit</button>
          </div>
        </div>
      </div>

      <app-confirmation-modal [open]="!!store.deleteActivityTarget()" title="Delete this activity?" message="The log entry is removed permanently."
        confirmLabel="Delete" [danger]="true" (confirmed)="removeActivity()" (cancelled)="store.deleteActivityTarget.set(null)"></app-confirmation-modal>
      <app-confirmation-modal [open]="!!store.deleteMemberTarget()" title="Delete member?"
        [message]="'This permanently removes ' + (store.deleteMemberTarget()?.firstName || '') + ' ' + (store.deleteMemberTarget()?.lastName || '') + ' and cannot be undone.'"
        confirmLabel="Delete" [danger]="true" (confirmed)="removeMember()" (cancelled)="store.deleteMemberTarget.set(null)"></app-confirmation-modal>
    </ng-container>

    <div *ngIf="store.toast() as t" class="fixed z-[70] bottom-4 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:translate-x-0 print:hidden" role="status" aria-live="polite">
      <p class="rounded-lg px-4 py-2.5 text-sm shadow-lg border" [ngClass]="t.kind === 'ok' ? 'bg-navy-card border-brand-green/50 text-brand-green' : 'bg-navy-card border-brand-error/50 text-brand-error'">{{ t.text }}</p>
    </div>
  `,
  styles: [`
    .lbl { display:block; font-size:11px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; color:#e8b84b; margin-bottom:.4rem; }
    .btn-ghost,.btn-gold { flex:1; display:flex; align-items:center; justify-content:center; min-height:46px; border-radius:.75rem; font-weight:600; font-size:.875rem; }
    .btn-ghost { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); color:#e0e8f5; }
    .btn-gold { color:#0d1525; background:linear-gradient(135deg,#e8b84b,#c9922a); } .btn-gold:disabled { opacity:.6; }
    .btn-ghost:focus-visible,.btn-gold:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }
  `]
})
export class CellgroupDialogsComponent {
  store = inject(CellgroupWorkspaceStore);
  private api = inject(CellgroupReportService);
  private cellgroupApi = inject(CellgroupService);
  private memberApi = inject(MemberService);

  field = FIELD;
  months = MONTHS_LONG;
  saving = signal(false);
  error = signal('');
  expected = isExpected;

  // activity form
  f: any = this.blankActivity();
  absent = new Set<string>();
  touched = false; more = false; showInactive = false;
  private editingId: string | null = null;
  // fund form
  fund: { month: number; amount: number | string; dateSubmitted: string; remarks: string } = { month: 1, amount: '', dateSubmitted: '', remarks: '' };
  fundExists = false;
  // leaders / edit
  lead = { leaderName: '', assistants: '' };
  edit = { name: '', description: '', motto: '', scriptureReference: '' };

  constructor() {
    effect(() => { const d = this.store.activityDialog(); untracked(() => d && this.openActivity(d.activity, d.mode)); });
    effect(() => { const d = this.store.fundDialog(); untracked(() => { if (d) { this.error.set(''); this.fund.month = d.month; this.loadFund(); } }); });
    effect(() => {
      const open = this.store.leadersDialog(); const r = this.store.report();
      untracked(() => { if (open && r) { this.error.set(''); this.lead = { leaderName: r.cellgroup.leaderName, assistants: r.cellgroup.assistantLeaders.join('\n') }; } });
    });
    effect(() => {
      const open = this.store.editDialog(); const r = this.store.report();
      untracked(() => { if (open && r) { this.error.set(''); const a = r.cellgroup.appearance; this.edit = { name: r.cellgroup.name, description: r.cellgroup.description, motto: a.motto, scriptureReference: a.scriptureReference }; } });
    });
  }

  roster = () => this.store.members().filter((m) => this.showInactive || isExpected(m) || this.absent.has(m._id));
  presentCount = () => this.roster().filter((m) => !this.absent.has(m._id)).length;

  private blankActivity() {
    return { date: localIso(), type: '', title: '', status: 'completed', startTime: '', venue: '', description: '', attendeeCount: 0 as number | string, remarks: '' };
  }

  // ───── activity ─────
  private openActivity(a: ActivityRecord | null, mode: 'activity' | 'attendance'): void {
    const r = this.store.report(); if (!r) return;
    this.error.set(''); this.saving.set(false);
    this.editingId = a ? a._id : null;
    this.showInactive = false;
    if (a) {
      this.f = { date: a.date, type: a.type, title: a.title || '', status: a.status || 'completed', startTime: a.startTime || '', venue: a.venue || '', description: a.description || '', attendeeCount: a.attendeeCount, remarks: a.remarks || '' };
      this.absent = new Set(a.absentMembers.map((m) => m._id));
      this.touched = true;
      this.more = !!(a.startTime || a.venue || a.description) && mode === 'activity';
    } else {
      this.f = { ...this.blankActivity(), type: r.activityTypes[0] || '' };
      this.absent = new Set();
      this.touched = false;
      this.more = false;
      this.suggest();
    }
  }
  onDate(): void {
    // A date in the future on a NEW activity means it is being scheduled, not logged.
    if (!this.editingId) this.f.status = this.f.date > localIso() ? 'scheduled' : 'completed';
  }
  togglePresent(id: string): void { this.absent.has(id) ? this.absent.delete(id) : this.absent.add(id); this.suggest(); }
  markAll(present: boolean): void { present ? this.absent.clear() : this.roster().forEach((m) => this.absent.add(m._id)); this.suggest(); }
  suggest(): void { if (!this.touched) this.f.attendeeCount = this.presentCount(); }

  saveActivity(): void {
    const scheduled = this.f.status === 'scheduled';
    const payload = {
      date: this.f.date, type: this.f.type, title: this.f.title, status: this.f.status, startTime: this.f.startTime,
      venue: this.f.venue, description: this.f.description, remarks: this.f.remarks,
      attendeeCount: scheduled ? 0 : Number(this.f.attendeeCount) || 0,
      absentMembers: scheduled ? [] : [...this.absent]
    };
    this.saving.set(true); this.error.set('');
    const req = this.editingId ? this.api.updateActivity(this.editingId, payload) : this.api.addActivity(this.store.cellgroupId(), payload);
    req.subscribe({
      next: () => { this.saving.set(false); this.store.activityDialog.set(null); this.store.reload(); this.store.notify(scheduled ? 'Activity scheduled.' : 'Saved.'); },
      error: (e) => { this.saving.set(false); this.error.set(e.error?.message || 'Could not save the activity.'); }
    });
  }

  removeActivity(): void {
    const a = this.store.deleteActivityTarget(); if (!a) return;
    this.api.deleteActivity(a._id).subscribe({
      next: () => { this.store.deleteActivityTarget.set(null); this.store.reload(); this.store.notify('Activity deleted.'); },
      error: (e) => { this.store.deleteActivityTarget.set(null); this.store.notify(e.error?.message || 'Could not delete.', 'error'); }
    });
  }
  editFromDetail(a: ActivityRecord): void { this.store.activityDetail.set(null); this.store.openActivity(a); }

  removeMember(): void {
    const m = this.store.deleteMemberTarget(); if (!m) return;
    this.memberApi.remove(m._id).subscribe({
      next: () => { this.store.deleteMemberTarget.set(null); this.store.reload(); this.store.notify('Member deleted.'); },
      error: (e) => { this.store.deleteMemberTarget.set(null); this.store.notify(e.error?.message || 'Could not delete the member.', 'error'); }
    });
  }

  // ───── fund ─────
  loadFund(): void {
    const rec = this.store.funds().find((x) => x.year === this.store.year() && x.month === this.fund.month);
    this.fundExists = !!rec;
    this.fund.amount = rec ? rec.amount : ''; this.fund.dateSubmitted = rec?.dateSubmitted || ''; this.fund.remarks = rec?.remarks || '';
  }
  saveFund(): void {
    this.saving.set(true); this.error.set('');
    this.api.saveFund(this.store.cellgroupId(), { year: this.store.year(), ...this.fund }).subscribe({
      next: () => { this.saving.set(false); this.store.fundDialog.set(null); this.store.reload(); this.store.notify('MTM Fund saved.'); },
      error: (e) => { this.saving.set(false); this.error.set(e.error?.message || 'Could not save.'); }
    });
  }

  // ───── leaders ─────
  saveLeaders(): void {
    this.saving.set(true); this.error.set('');
    const assistantLeaders = this.lead.assistants.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
    this.api.updateLeaders(this.store.cellgroupId(), { leaderName: this.lead.leaderName.trim(), assistantLeaders }).subscribe({
      next: () => { this.saving.set(false); this.store.leadersDialog.set(false); this.store.reload(); this.store.notify('Leaders updated.'); },
      error: (e) => { this.saving.set(false); this.error.set(e.error?.message || 'Could not save.'); }
    });
  }

  // ───── edit cellgroup ─────
  saveEdit(): void {
    const r = this.store.report(); if (!r) return;
    this.saving.set(true); this.error.set('');
    const rename: Observable<unknown> = this.store.isSystemAdmin() && this.edit.name.trim() && this.edit.name.trim() !== r.cellgroup.name
      ? this.cellgroupApi.update(r.cellgroup._id, { name: this.edit.name.trim() }) : of(null);
    rename.pipe(concatMap(() => this.api.updateAppearance(r.cellgroup._id, {
      description: this.edit.description, motto: this.edit.motto, scriptureReference: this.edit.scriptureReference
    }))).subscribe({
      next: () => { this.saving.set(false); this.store.editDialog.set(false); this.store.reload(); this.store.notify('Cellgroup updated.'); },
      error: (e) => { this.saving.set(false); this.error.set(e.error?.message || 'Could not save.'); }
    });
  }
  uploadLogo(e: Event): void {
    const input = e.target as HTMLInputElement; const file = input.files?.[0]; input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { this.error.set('Please choose a JPG, PNG or WEBP image.'); return; }
    if (file.size > 1024 * 1024) { this.error.set('Logos must be under 1 MB.'); return; }
    this.error.set('');
    this.api.uploadImage(this.store.cellgroupId(), 'logo', file).subscribe({
      next: () => { this.store.reload(); this.store.notify('Logo updated.'); },
      error: (er) => this.error.set(er.error?.message || 'Could not upload the logo.')
    });
  }
  removeLogo(): void {
    this.api.deleteImage(this.store.cellgroupId(), 'logo').subscribe({ next: () => { this.store.reload(); this.store.notify('Logo removed.'); }, error: (er) => this.error.set(er.error?.message || 'Could not remove the logo.') });
  }
}
