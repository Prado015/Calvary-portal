import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DailyWord, DailyWordService, OFFLINE_VERSE } from '../../../core/services/daily-word.service';
import { bibleReadUrl, formatVerseForCopy, longDate, manilaToday } from '../../../core/utils/bible';
import { IconComponent } from '../icon/icon.component';

// The Daily Word card on the dashboard. Same verse for every department (managed in Settings → Daily Word),
// refreshed at midnight Manila time, and still showing the last verse if the server is unreachable.
@Component({
  selector: 'app-daily-word-panel',
  host: { class: 'block h-full' },
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <section class="relative isolate overflow-hidden h-full rounded-2xl border border-brand-border bg-navy-card flex flex-col" aria-labelledby="dwp-h">
      <div class="absolute inset-0 -z-10 bg-cover bg-center opacity-50" [style.background-image]="'url(' + scene() + ')'"></div>
      <div class="absolute inset-0 -z-10 bg-gradient-to-b from-navy-card/80 via-navy-card/70 to-navy-card/95"></div>
      <div class="p-5 flex flex-col flex-1">
        <h3 id="dwp-h" class="flex items-center gap-2 text-white font-semibold"><app-icon name="book-open" [size]="19" extraClass="text-gold-light"></app-icon>Daily Word</h3>
        <p class="text-[11px] text-brand-muted mt-0.5 flex items-center gap-1.5"><app-icon name="calendar" [size]="12"></app-icon>{{ dateLabel() }}</p>

        <blockquote class="flex-1 flex items-center justify-center text-center my-4">
          <p class="font-display italic text-lg leading-snug text-white" style="text-shadow: 0 1px 8px rgba(0,0,0,.5)">“{{ verse().text }}”</p>
        </blockquote>
        <p class="mx-auto rounded-full bg-gold-btn text-navy text-xs font-bold px-3.5 py-1">{{ verse().reference }} ({{ verse().translation }})</p>
        <p *ngIf="verse().devotionalMessage" class="text-center text-xs text-brand-text/80 mt-3">{{ verse().devotionalMessage }}</p>

        <div class="grid grid-cols-2 gap-2 mt-4">
          <button type="button" (click)="copy()" class="btn"><app-icon [name]="copied() ? 'check' : 'copy'" [size]="14"></app-icon>{{ copied() ? 'Copied' : 'Copy Verse' }}</button>
          <a [href]="verse().readUrl || fallbackUrl()" target="_blank" rel="noopener noreferrer" class="btn" [attr.aria-label]="'Read ' + verse().reference + ' on Bible Gateway (opens in a new tab)'"><app-icon name="book-open" [size]="14"></app-icon>Read Bible</a>
        </div>
        <span class="sr-only" aria-live="polite">{{ copied() ? 'Verse copied to clipboard' : '' }}</span>
      </div>
    </section>
  `,
  styles: [`.btn { display:flex; align-items:center; justify-content:center; gap:.4rem; min-height:40px; border-radius:.7rem; font-size:.78rem; font-weight:600; color:rgb(var(--c-text)); background:rgb(var(--c-bg) / .55); border:1px solid rgba(255,255,255,.12); transition:border-color .15s; }
    .btn:hover { border-color: rgb(var(--c-accent-light) / .6); } .btn:focus-visible { outline:2px solid rgb(var(--c-accent-light)); outline-offset:2px; }`]
})
export class DailyWordPanelComponent implements OnInit {
  private api = inject(DailyWordService);
  private destroyRef = inject(DestroyRef);

  verse = signal<DailyWord>(OFFLINE_VERSE);
  date = signal(manilaToday());
  copied = signal(false);

  dateLabel = () => longDate(this.date());
  scene = () => this.verse().backgroundImageUrl || '/backgrounds/sunrise-mountains.svg';
  fallbackUrl = () => bibleReadUrl(this.verse().reference, this.verse().translation);

  ngOnInit(): void {
    const cached = this.api.readCache();
    if (cached && cached.date === manilaToday()) { this.verse.set(cached.verse); this.date.set(cached.date); }
    this.load();
    const timer = setInterval(() => { if (manilaToday() !== this.date()) this.load(); }, 5 * 60 * 1000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  private load(): void {
    this.api.today().subscribe({
      next: ({ date, verse }) => { this.verse.set(verse); this.date.set(date); this.api.writeCache(date, verse); },
      error: () => { const c = this.api.readCache(); if (c && this.verse().source === 'fallback') this.verse.set(c.verse); }
    });
  }

  async copy(): Promise<void> {
    const v = this.verse(); const text = formatVerseForCopy(v.text, v.reference, v.translation);
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch { /* nothing more to do */ } document.body.removeChild(ta);
    }
    this.copied.set(true); setTimeout(() => this.copied.set(false), 2000);
  }
}
