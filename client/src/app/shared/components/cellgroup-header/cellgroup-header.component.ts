import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CellgroupAppearance } from '../../../core/services/cellgroup-report.service';
import { backgroundUrl, DEFAULT_APPEARANCE, initials } from '../../../core/utils/cellgroup-stats';
import { bibleReadUrl } from '../../../core/utils/bible';
import { IconComponent } from '../icon/icon.component';

// The hero banner of a cellgroup page. Everything comes from the selected cellgroup; the same component serves every ministry.
// Text always sits on a dark scrim, so it stays readable whatever image is chosen.
@Component({
  selector: 'app-cellgroup-header',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  template: `
    <header class="relative flex flex-col min-h-[260px] sm:min-h-[340px] lg:min-h-[380px] rounded-xl overflow-hidden border border-brand-border bg-[#0b1a33] isolate">
      <!-- image -->
      <div class="absolute inset-0 -z-10 bg-no-repeat"
           [style.background-image]="bgUrl ? 'url(' + bgUrl + ')' : 'none'"
           [style.background-size]="a.backgroundSize" [style.background-position]="a.backgroundPosition"
           [style.filter]="a.blur ? 'blur(' + a.blur + 'px)' : 'none'" [style.transform]="a.blur ? 'scale(1.06)' : 'none'"></div>
      <div *ngIf="!bgUrl" class="absolute inset-0 -z-10 bg-gradient-to-br from-[#0b1a33] via-[#13213a] to-[#2a2410]"></div>
      <!-- user-controlled overlay + a fixed reading scrim (so text is legible even with the overlay off) -->
      <div class="absolute inset-0 -z-10 bg-[#071321]" [style.opacity]="a.overlayEnabled ? a.overlayOpacity / 100 : 0"></div>
      <div class="absolute inset-0 -z-10 bg-gradient-to-r from-[#071321]/85 via-[#071321]/45 to-transparent"></div>
      <div class="absolute inset-x-0 bottom-0 h-1/2 -z-10 bg-gradient-to-t from-[#071321]/80 to-transparent"></div>

      <div class="flex-1 flex flex-col p-4 sm:p-6 pb-3 sm:pb-4">
        <a [routerLink]="backLink" class="inline-flex items-center gap-1.5 text-xs text-white/85 hover:text-gold-light min-h-[32px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light rounded">
          <app-icon name="chevron-left" [size]="14"></app-icon>Back to Cellgroups
        </a>

        <div class="mt-auto pt-8 sm:pt-12 flex flex-wrap items-start justify-between gap-4">
          <div class="flex items-center gap-4 min-w-0">
            <div class="shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 border-gold-light/80 bg-[#071321]/70 flex items-center justify-center overflow-hidden">
              <img *ngIf="a.logoUrl" [src]="a.logoUrl" [alt]="name + ' logo'" class="w-full h-full object-cover" />
              <app-icon *ngIf="!a.logoUrl" name="mountain" [size]="34" extraClass="text-white"></app-icon>
            </div>
            <div class="min-w-0 sm:border-l-2 sm:border-gold-light/80 sm:pl-4">
              <h1 class="font-display text-2xl sm:text-4xl font-bold text-white leading-tight break-words" style="text-shadow: 0 2px 10px rgba(0,0,0,.55)">{{ name }}</h1>
              <p class="text-sm sm:text-base text-white/90" style="text-shadow: 0 1px 6px rgba(0,0,0,.6)">{{ department }} · Cellgroup Monitoring</p>
              <p *ngIf="description" class="mt-1 text-xs sm:text-sm text-white/80 max-w-xl">{{ description }}</p>
            </div>
          </div>

          <div class="hidden md:block self-center max-w-xs border-l-2 border-gold-light/80 pl-4" *ngIf="a.motto || a.scriptureReference">
            <p *ngIf="a.motto" class="font-display italic text-base text-white" style="text-shadow: 0 1px 6px rgba(0,0,0,.6)">“{{ a.motto }}”</p>
            <a *ngIf="a.scriptureReference" [href]="readUrl" target="_blank" rel="noopener noreferrer"
               class="inline-block mt-2 rounded-full bg-gold-btn text-navy text-xs font-bold px-3 py-1 hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">{{ a.scriptureReference }}</a>
          </div>

          <div *ngIf="canEdit" class="flex sm:flex-col gap-2 w-full sm:w-auto">
            <button type="button" (click)="editClicked.emit()" class="hdr-btn border-white/40 text-white hover:bg-white/10">
              <app-icon name="pencil" [size]="14"></app-icon>Edit Cellgroup
            </button>
            <button type="button" (click)="backgroundClicked.emit()" class="hdr-btn border-gold-light/80 text-gold-light hover:bg-gold/15">
              <app-icon name="image" [size]="14"></app-icon>Change Background
            </button>
          </div>
        </div>

        <!-- motto/verse on small screens -->
        <div class="md:hidden mt-3 flex flex-wrap items-center gap-2" *ngIf="a.motto || a.scriptureReference">
          <p *ngIf="a.motto" class="font-display italic text-sm text-white">“{{ a.motto }}”</p>
          <a *ngIf="a.scriptureReference" [href]="readUrl" target="_blank" rel="noopener noreferrer" class="rounded-full bg-gold-btn text-navy text-xs font-bold px-3 py-1">{{ a.scriptureReference }}</a>
        </div>
      </div>

      <ng-content></ng-content>
    </header>
  `,
  styles: [`.hdr-btn { display:inline-flex; align-items:center; justify-content:center; gap:.4rem; flex:1; min-height:40px; padding:0 1rem; border-width:1px; border-radius:.6rem; font-size:.8rem; font-weight:600; background:rgba(7,19,33,.55); transition:background .15s; }
   .hdr-btn:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }`]
})
export class CellgroupHeaderComponent {
  @Input() name = '';
  @Input() department = '';
  @Input() description = '';
  @Input() backLink: any[] = ['/'];
  @Input() canEdit = false;
  @Input() set appearance(v: CellgroupAppearance | null) { this.a = { ...DEFAULT_APPEARANCE, ...(v || {}) }; this.bgUrl = backgroundUrl(this.a); }
  @Output() editClicked = new EventEmitter<void>();
  @Output() backgroundClicked = new EventEmitter<void>();

  a: CellgroupAppearance = { ...DEFAULT_APPEARANCE };
  bgUrl = backgroundUrl(DEFAULT_APPEARANCE);
  get readUrl(): string { return bibleReadUrl(this.a.scriptureReference, 'KJV'); }
  initials = initials;
}
