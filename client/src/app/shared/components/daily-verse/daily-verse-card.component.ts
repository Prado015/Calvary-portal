import { Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DailyWord, DailyWordService, OFFLINE_VERSE } from '../../../core/services/daily-word.service';
import { bibleReadUrl, formatVerseForCopy, longDate, manilaToday } from '../../../core/utils/bible';
import { IconComponent } from '../icon/icon.component';

const COLLAPSE_KEY = 'ct_daily_word_collapsed';
const DEFAULT_SCENE = '/backgrounds/sunrise-mountains.svg';

// The Daily Word card + "It's All About Jesus." tagline that sits at the bottom of every portal sidebar.
// One shared component: Youth, LM, AMM, the admin back office and the ushering portal all render this same card,
// and the server hands every one of them the same verse for the day (Asia/Manila).
@Component({
  selector: 'app-daily-verse-card',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <section class="print:hidden rounded-xl overflow-hidden border border-brand-border bg-navy-input/60" aria-labelledby="dw-heading">
      <!-- Scenic strip + heading (the whole strip toggles the card on short screens) -->
      <button type="button" (click)="toggle()" [attr.aria-expanded]="!collapsed()" aria-controls="dw-body"
              class="relative w-full h-16 flex items-end justify-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
              [style.background-image]="'linear-gradient(to top, rgba(8,25,44,.92), rgba(8,25,44,.15)), url(' + scene() + ')'"
              style="background-size: cover; background-position: center;">
        <span class="flex items-center gap-2 pb-1.5">
          <app-icon name="book-open" [size]="17" extraClass="text-gold-light"></app-icon>
          <span id="dw-heading" class="text-[13px] font-bold tracking-[0.14em] text-gold-light">DAILY WORD</span>
          <app-icon [name]="collapsed() ? 'chevron-down' : 'chevron-up'" [size]="14" extraClass="text-brand-muted"></app-icon>
        </span>
      </button>

      <div id="dw-body" *ngIf="!collapsed()" class="px-3 pb-3 pt-2 text-center">
        <p class="text-[11px] text-brand-muted flex items-center justify-center gap-1.5">
          <app-icon name="calendar" [size]="12"></app-icon>{{ dateLabel() }}
        </p>
        <div class="my-2 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent"></div>

        <blockquote class="font-display italic text-[14px] leading-snug text-white max-h-40 overflow-y-auto px-0.5">
          “{{ verse().text }}”
        </blockquote>

        <p class="mt-2 inline-block rounded-full bg-gold-btn text-navy text-[11px] font-bold px-3 py-1">
          {{ verse().reference }} ({{ verse().translation }})
        </p>

        <div class="grid grid-cols-2 gap-2 mt-3">
          <button type="button" (click)="copy()"
                  class="flex items-center justify-center gap-1.5 min-h-[36px] rounded-lg border border-brand-border bg-navy-card text-[11px] font-medium text-brand-text hover:border-gold/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light">
            <app-icon [name]="copied() ? 'check' : 'copy'" [size]="13"></app-icon>{{ copied() ? 'Copied' : 'Copy Verse' }}
          </button>
          <a [href]="verse().readUrl || fallbackUrl()" target="_blank" rel="noopener noreferrer"
             [attr.aria-label]="'Read ' + verse().reference + ' on Bible Gateway (opens in a new tab)'"
             class="flex items-center justify-center gap-1.5 min-h-[36px] rounded-lg border border-brand-border bg-navy-card text-[11px] font-medium text-brand-text hover:border-gold/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light">
            <app-icon name="book-open" [size]="13"></app-icon>Read Bible
          </a>
        </div>
        <p *ngIf="verse().devotionalMessage" class="mt-2 text-[11px] text-brand-muted leading-snug">{{ verse().devotionalMessage }}</p>
        <span class="sr-only" aria-live="polite">{{ copied() ? 'Verse copied to clipboard' : '' }}</span>
      </div>
    </section>

    <p class="print:hidden mt-3 text-center font-display italic text-[15px] text-gold-light/90" style="letter-spacing: .01em">
      It’s All About Jesus.
      <span class="block mx-auto mt-0.5 h-[3px] w-24 rounded-full bg-gradient-to-r from-transparent via-gold-light to-transparent"></span>
    </p>
  `
})
export class DailyVerseCardComponent implements OnInit {
  private api = inject(DailyWordService);
  private destroyRef = inject(DestroyRef);

  /** Start folded on short screens so the navigation never has to scroll because of this card. */
  @Input() startCollapsedWhenShort = true;

  verse = signal<DailyWord>(OFFLINE_VERSE);
  date = signal(manilaToday());
  collapsed = signal(false);
  copied = signal(false);

  dateLabel = () => longDate(this.date());
  scene = () => this.verse().backgroundImageUrl || DEFAULT_SCENE;
  fallbackUrl = () => bibleReadUrl(this.verse().reference, this.verse().translation);

  ngOnInit(): void {
    // Remembered choice wins; otherwise fold the card on short screens.
    let saved: string | null = null;
    try { saved = localStorage.getItem(COLLAPSE_KEY); } catch { /* ignore */ }
    if (saved !== null) this.collapsed.set(saved === '1');
    else if (this.startCollapsedWhenShort && typeof window !== 'undefined' && window.innerHeight < 720) this.collapsed.set(true);

    // Show the last verse this device saw immediately (if it is today's), then ask the server.
    const cached = this.api.readCache();
    if (cached && cached.date === manilaToday()) { this.verse.set(cached.verse); this.date.set(cached.date); }
    this.load();

    // The verse changes at midnight in Manila: re-check when the tab regains focus and every few minutes.
    const timer = setInterval(() => this.refreshIfNewDay(), 5 * 60 * 1000);
    const onVisible = () => { if (document.visibilityState === 'visible') this.refreshIfNewDay(); };
    document.addEventListener('visibilitychange', onVisible);
    this.destroyRef.onDestroy(() => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); });
  }

  private refreshIfNewDay(): void { if (manilaToday() !== this.date()) this.load(); }

  private load(): void {
    this.api.today().subscribe({
      next: ({ date, verse }) => { this.verse.set(verse); this.date.set(date); this.api.writeCache(date, verse); },
      error: () => {
        // Server unreachable: keep whatever we already show; if we have nothing from today, the cached verse or the built-in one stays.
        const cached = this.api.readCache();
        if (cached && this.verse().source === 'fallback') this.verse.set(cached.verse);
        this.date.set(manilaToday());
      }
    });
  }

  toggle(): void {
    this.collapsed.update((c) => !c);
    try { localStorage.setItem(COLLAPSE_KEY, this.collapsed() ? '1' : '0'); } catch { /* ignore */ }
  }

  async copy(): Promise<void> {
    const v = this.verse();
    const text = formatVerseForCopy(v.text, v.reference, v.translation);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers / non-secure pages: fall back to a temporary textarea.
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* nothing more we can do */ }
      document.body.removeChild(ta);
    }
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }
}
