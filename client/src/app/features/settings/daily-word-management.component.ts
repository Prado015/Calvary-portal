import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DailyVersePayload, DailyVerseRecord, DailyWord, DailyWordService, DailyWordSettings } from '../../core/services/daily-word.service';
import { bibleReadUrl, longDate, manilaToday } from '../../core/utils/bible';
import { PRESET_BACKGROUNDS } from '../../core/utils/cellgroup-stats';
import { ConfirmationModalComponent } from '../../shared/components/modals/confirmation-modal.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

type Tab = 'upcoming' | 'draft' | 'archived' | 'all';
const blank = (): DailyVersePayload => ({ reference: '', verseText: '', translation: 'KJV', publicationDate: manilaToday(), devotionalMessage: '', backgroundImageUrl: '', status: 'draft' });

// Settings → Daily Word. Administrators schedule verses (Manual) or let the curated KJV collection fill the gaps (Automatic).
// Nothing here writes scripture for you: you type or paste the passage from a verified public-domain source.
@Component({
  selector: 'app-daily-word-management',
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, IconComponent, ConfirmationModalComponent],
  template: `
    <section class="bg-navy-card border border-brand-border rounded-brand p-4 sm:p-5" aria-labelledby="dwm-h">
      <div class="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 id="dwm-h" class="text-sm font-semibold text-white flex items-center gap-2"><app-icon name="book-open" [size]="17" extraClass="text-gold-light"></app-icon>Daily Word Management</h2>
          <p class="text-xs text-brand-muted mt-0.5">The verse in every ministry's sidebar. Same verse everywhere, changes at midnight in Manila.</p>
        </div>
        <button type="button" class="btn-gold" (click)="startNew()"><app-icon name="plus" [size]="15"></app-icon>Add Bible Verse</button>
      </div>

      <!-- Mode -->
      <fieldset class="mb-5">
        <legend class="lbl">Publication mode</legend>
        <div class="grid sm:grid-cols-2 gap-2">
          <label class="mode" [class.mode-on]="settings()?.mode === 'manual'"><input type="radio" class="sr-only" name="mode" value="manual" [checked]="settings()?.mode === 'manual'" (change)="setMode('manual')" />
            <span class="font-semibold text-white">Manual</span><span class="text-xs text-brand-muted">Only verses you schedule are shown. A safe fallback verse appears on days with none.</span></label>
          <label class="mode" [class.mode-on]="settings()?.mode === 'automatic'"><input type="radio" class="sr-only" name="mode" value="automatic" [checked]="settings()?.mode === 'automatic'" (change)="setMode('automatic')" />
            <span class="font-semibold text-white">Automatic</span><span class="text-xs text-brand-muted">Your scheduled verses come first; other days use the curated KJV collection ({{ settings()?.curatedCount || 0 }} verses).</span></label>
        </div>
      </fieldset>

      <div class="grid lg:grid-cols-5 gap-5">
        <!-- Form -->
        <form class="lg:col-span-3" (ngSubmit)="save('draft')" #fm="ngForm" *ngIf="editing() as e">
          <h3 class="text-white text-sm font-semibold mb-3">{{ e.id ? 'Edit Bible verse' : 'Add Bible verse' }}</h3>
          <div class="grid sm:grid-cols-2 gap-3 mb-3">
            <div><label class="lbl" for="dw-ref">Scripture reference</label><input id="dw-ref" [(ngModel)]="form.reference" name="reference" required placeholder="e.g. Psalm 119:105" class="inp w-full" /></div>
            <div><label class="lbl" for="dw-tr">Translation</label>
              <select id="dw-tr" [(ngModel)]="form.translation" name="translation" class="inp w-full"><option *ngFor="let t of settings()?.translations || ['KJV','WEB','ASV']" [value]="t">{{ t }}</option></select></div>
          </div>
          <label class="lbl" for="dw-txt">Verse text</label>
          <textarea id="dw-txt" [(ngModel)]="form.verseText" name="verseText" required rows="3" maxlength="2000" class="inp w-full !py-3 mb-1" placeholder="Paste the passage exactly as printed in the chosen translation"></textarea>
          <p class="text-[11px] text-brand-muted mb-3">Use verified public-domain text only (KJV, WEB, ASV). Licensed translations such as NIV or ESV cannot be stored here.</p>
          <div class="grid sm:grid-cols-2 gap-3 mb-3">
            <div><label class="lbl" for="dw-date">Publication date</label><input id="dw-date" type="date" [(ngModel)]="form.publicationDate" name="publicationDate" required class="inp w-full" /></div>
            <div><label class="lbl" for="dw-bg">Background image (optional)</label>
              <select id="dw-bg" [(ngModel)]="form.backgroundImageUrl" name="backgroundImageUrl" class="inp w-full"><option value="">Default scene</option><option *ngFor="let p of presets" [value]="p.url">{{ p.label }}</option></select></div>
          </div>
          <label class="lbl" for="dw-dev">Devotional message (optional)</label>
          <textarea id="dw-dev" [(ngModel)]="form.devotionalMessage" name="devotionalMessage" rows="2" maxlength="1000" class="inp w-full !py-3 mb-3"></textarea>
          <p *ngIf="error()" class="text-brand-error text-sm mb-3" role="alert">{{ error() }}</p>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn-ghost" (click)="cancel()">Cancel</button>
            <button type="submit" class="btn-ghost" [disabled]="saving() || fm.invalid">Save as draft</button>
            <button type="button" class="btn-gold" [disabled]="saving() || fm.invalid" (click)="save('published')">{{ form.publicationDate > today ? 'Schedule' : form.publicationDate === today ? 'Publish for today' : 'Publish' }}</button>
          </div>
        </form>

        <!-- Preview -->
        <div [class]="editing() ? 'lg:col-span-2' : 'lg:col-span-5 max-w-xs'">
          <h3 class="text-white text-sm font-semibold mb-3">{{ editing() ? 'Preview' : "Showing today" }}</h3>
          <div class="rounded-xl overflow-hidden border border-brand-border bg-navy-input/60 max-w-xs">
            <div class="h-16 flex items-end justify-center pb-1.5" [style.background-image]="'linear-gradient(to top, rgba(8,25,44,.92), rgba(8,25,44,.15)), url(' + previewScene() + ')'" style="background-size:cover;background-position:center">
              <span class="flex items-center gap-2 text-[13px] font-bold tracking-[0.14em] text-gold-light"><app-icon name="book-open" [size]="16"></app-icon>DAILY WORD</span></div>
            <div class="px-3 pb-3 pt-2 text-center">
              <p class="text-[11px] text-brand-muted">{{ previewDate() }}</p><div class="my-2 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent"></div>
              <p class="font-display italic text-[14px] leading-snug text-white">“{{ previewVerse().text || 'Your verse text appears here' }}”</p>
              <p class="mt-2 inline-block rounded-full bg-gold-btn text-navy text-[11px] font-bold px-3 py-1">{{ previewVerse().reference || 'Reference' }} ({{ previewVerse().translation }})</p>
              <p *ngIf="previewVerse().source && !editing()" class="text-[10px] text-brand-muted mt-2">Source: {{ previewVerse().source }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- History -->
      <div class="mt-6">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 class="text-white text-sm font-semibold">Verse history</h3>
          <div class="flex gap-1 text-xs" role="tablist" aria-label="Verse list">
            <button type="button" role="tab" *ngFor="let t of tabs" (click)="tab.set(t.key)" [attr.aria-selected]="tab() === t.key" class="px-3 min-h-[36px] rounded-full border"
                    [ngClass]="tab() === t.key ? 'bg-gold/20 border-gold-light text-gold-light font-semibold' : 'border-brand-border text-brand-muted'">{{ t.label }}</button>
          </div>
        </div>
        <p *ngIf="!shown().length" class="text-sm text-brand-muted text-center py-8">Nothing here yet.</p>
        <div *ngIf="shown().length" class="overflow-x-auto">
          <table class="w-full text-sm min-w-[640px]">
            <thead><tr class="text-brand-muted text-xs uppercase text-left"><th class="px-3 pb-2 font-medium">Date</th><th class="px-3 pb-2 font-medium">Verse</th><th class="px-3 pb-2 font-medium">Status</th><th class="px-3 pb-2"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              <tr *ngFor="let v of shown()" class="border-t border-brand-border align-top">
                <td class="px-3 py-2.5 whitespace-nowrap">{{ v.publicationDate | date:'MMM d, y' }}<span *ngIf="v.publicationDate === today" class="block text-[10px] text-gold-light">today</span></td>
                <td class="px-3 py-2.5"><span class="text-white">{{ v.reference }} ({{ v.translation }})</span><span class="block text-xs text-brand-muted line-clamp-1">{{ v.verseText }}</span></td>
                <td class="px-3 py-2.5"><span class="text-[11px] px-2 py-0.5 rounded-full capitalize" [ngClass]="v.status === 'published' ? (v.publicationDate > today ? 'bg-blue-500/15 text-blue-300' : 'bg-brand-green/15 text-brand-green') : v.status === 'draft' ? 'bg-gold/15 text-gold-light' : 'bg-brand-muted/20 text-brand-muted'">{{ v.status === 'published' && v.publicationDate > today ? 'scheduled' : v.status }}</span></td>
                <td class="px-3 py-2.5 text-right whitespace-nowrap">
                  <a [href]="read(v)" target="_blank" rel="noopener noreferrer" class="act" [attr.aria-label]="'Read ' + v.reference + ' (opens in a new tab)'"><app-icon name="external-link" [size]="15"></app-icon></a>
                  <button type="button" class="act" (click)="edit(v)" [attr.aria-label]="'Edit ' + v.reference"><app-icon name="pencil" [size]="15"></app-icon></button>
                  <button *ngIf="v.status === 'draft'" type="button" class="act" (click)="publish(v)" [attr.aria-label]="'Publish ' + v.reference"><app-icon name="check" [size]="15"></app-icon></button>
                  <button *ngIf="v.status !== 'archived'" type="button" class="act" (click)="archive(v)" [attr.aria-label]="'Archive ' + v.reference"><app-icon name="archive" [size]="15"></app-icon></button>
                  <button *ngIf="v.status !== 'published'" type="button" class="act hover:!text-brand-error" (click)="deleteTarget.set(v)" [attr.aria-label]="'Delete ' + v.reference"><app-icon name="trash-2" [size]="15"></app-icon></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p *ngIf="notice()" class="text-brand-green text-sm mt-3" role="status">{{ notice() }}</p>
    </section>

    <app-confirmation-modal [open]="!!deleteTarget()" title="Delete this verse permanently?" message="It will be removed from the history. Archive it instead if you only want it to stop showing."
      confirmLabel="Delete" [danger]="true" (confirmed)="removeForever()" (cancelled)="deleteTarget.set(null)"></app-confirmation-modal>
  `,
  styles: [`
    .lbl { display:block; font-size:11px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; color:#e8b84b; margin-bottom:.3rem; }
    .inp { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); border-radius:.6rem; min-height:44px; padding:0 .75rem; font-size:.85rem; color:#e0e8f5; outline:none; } .inp:focus { border-color:rgba(232,184,75,.6); }
    .btn-ghost,.btn-gold { display:inline-flex; align-items:center; gap:.4rem; min-height:44px; padding:0 1rem; border-radius:.6rem; font-size:.85rem; font-weight:600; }
    .btn-ghost { background:#0d1a2e; border:1px solid rgba(255,255,255,.1); color:#e0e8f5; } .btn-gold { color:#0d1525; background:linear-gradient(135deg,#e8b84b,#c9922a); }
    .btn-ghost:disabled,.btn-gold:disabled { opacity:.55; }
    .btn-ghost:focus-visible,.btn-gold:focus-visible,.act:focus-visible,.mode:focus-within { outline:2px solid #e8b84b; outline-offset:2px; }
    .mode { display:flex; flex-direction:column; gap:.25rem; padding:.75rem; border-radius:.75rem; border:1px solid rgba(255,255,255,.1); cursor:pointer; } .mode-on { border-color:#e8b84b; background:rgba(201,146,42,.12); }
    .act { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:.5rem; color:#6b7f99; } .act:hover { color:#e8b84b; background:#0d1a2e; }
  `]
})
export class DailyWordManagementComponent implements OnInit {
  private api = inject(DailyWordService);

  today = manilaToday();
  presets = PRESET_BACKGROUNDS;
  tabs: { key: Tab; label: string }[] = [{ key: 'upcoming', label: 'Scheduled & live' }, { key: 'draft', label: 'Drafts' }, { key: 'archived', label: 'Archived' }, { key: 'all', label: 'All' }];

  settings = signal<DailyWordSettings | null>(null);
  verses = signal<DailyVerseRecord[]>([]);
  live = signal<DailyWord | null>(null);
  tab = signal<Tab>('upcoming');
  editing = signal<{ id: string | null } | null>(null);
  form: DailyVersePayload = blank();
  saving = signal(false); error = signal(''); notice = signal('');
  deleteTarget = signal<DailyVerseRecord | null>(null);

  shown = computed(() => {
    const t = this.tab();
    return this.verses().filter((v) => t === 'all' || (t === 'upcoming' ? v.status === 'published' : v.status === t));
  });
  previewVerse = () => this.editing() ? { text: this.form.verseText, reference: this.form.reference, translation: this.form.translation, source: '' } : { text: this.live()?.text || '', reference: this.live()?.reference || '', translation: this.live()?.translation || 'KJV', source: this.live()?.source || '' };
  previewScene = () => (this.editing() ? this.form.backgroundImageUrl : this.live()?.backgroundImageUrl) || '/backgrounds/sunrise-mountains.svg';
  previewDate = () => longDate(this.editing() ? this.form.publicationDate || this.today : this.today);
  read = (v: DailyVerseRecord) => v.readUrl || bibleReadUrl(v.reference, v.translation);

  ngOnInit(): void { this.refresh(); this.api.settings().subscribe((s) => this.settings.set(s)); }

  private refresh(): void {
    this.api.list().subscribe({ next: (r) => { this.verses.set(r.data); this.today = r.today; } });
    this.api.preview(this.today).subscribe({ next: (v) => this.live.set(v) });
  }
  private flash(msg: string): void { this.notice.set(msg); setTimeout(() => this.notice.set(''), 4000); }

  setMode(mode: 'manual' | 'automatic'): void {
    this.api.saveMode(mode).subscribe({ next: (s) => { this.settings.set(s); this.flash(`Mode set to ${mode}.`); this.refresh(); }, error: (e) => this.error.set(e.error?.message || 'Could not change the mode.') });
  }

  startNew(): void { this.form = blank(); this.error.set(''); this.editing.set({ id: null }); }
  edit(v: DailyVerseRecord): void {
    this.form = { reference: v.reference, verseText: v.verseText, translation: v.translation, publicationDate: v.publicationDate, devotionalMessage: v.devotionalMessage || '', backgroundImageUrl: v.backgroundImageUrl || '', status: v.status };
    this.error.set(''); this.editing.set({ id: v._id });
  }
  cancel(): void { this.editing.set(null); this.error.set(''); }

  save(status: 'draft' | 'published'): void {
    const e = this.editing(); if (!e) return;
    this.saving.set(true); this.error.set('');
    const payload = { ...this.form, status };
    const req = e.id ? this.api.update(e.id, payload) : this.api.create(payload);
    req.subscribe({
      next: () => { this.saving.set(false); this.editing.set(null); this.flash(status === 'published' ? 'Verse published.' : 'Draft saved.'); this.refresh(); },
      error: (er) => { this.saving.set(false); this.error.set(er.error?.message || 'Could not save the verse.'); }
    });
  }
  publish(v: DailyVerseRecord): void {
    this.api.update(v._id, { status: 'published' }).subscribe({ next: () => { this.flash('Verse published.'); this.refresh(); }, error: (er) => this.error.set(er.error?.message || 'Could not publish.') });
  }
  archive(v: DailyVerseRecord): void {
    this.api.archive(v._id).subscribe({ next: () => { this.flash('Verse archived.'); this.refresh(); }, error: (er) => this.error.set(er.error?.message || 'Could not archive.') });
  }
  removeForever(): void {
    const v = this.deleteTarget(); if (!v) return;
    this.api.removePermanently(v._id).subscribe({ next: () => { this.deleteTarget.set(null); this.flash('Verse deleted.'); this.refresh(); }, error: (er) => { this.deleteTarget.set(null); this.error.set(er.error?.message || 'Could not delete.'); } });
  }
}
