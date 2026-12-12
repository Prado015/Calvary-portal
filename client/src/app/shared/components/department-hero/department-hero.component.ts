import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ResolvedTheme } from '../../../core/utils/department-theme';
import { IconComponent } from '../icon/icon.component';

// The banner at the top of a department dashboard. All text and the image come from Appearance & Branding;
// with no image it is a clean department-coloured banner (no placeholder pictures). Each person can fold it away.
@Component({
  selector: 'app-department-hero',
  host: { class: 'block' },
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <section *ngIf="theme?.hero?.enabled" class="relative isolate overflow-hidden rounded-2xl border border-brand-border mb-5 transition-[min-height] duration-200"
             [class.min-h-[168px]]="!collapsed" [class.sm:min-h-[200px]]="!collapsed" [attr.aria-label]="theme!.hero.eyebrow + ' banner'">
      <!-- image (uploaded hero, or the portal background when its scope is "hero") -->
      <div *ngIf="image && !failed" class="absolute inset-0 -z-10 bg-no-repeat bg-cover" [style.background-image]="'url(&quot;' + image + '&quot;)'" [style.background-position]="position"></div>
      <img *ngIf="image" [src]="image" alt="" hidden loading="lazy" (error)="failed = true" (load)="failed = false" />
      <!-- no image: department-coloured banner with a subtle pattern -->
      <div *ngIf="!image || failed" class="absolute inset-0 -z-10"
           style="background: radial-gradient(700px 260px at 88% 0%, rgb(var(--c-accent) / .28), transparent 62%), radial-gradient(600px 300px at 0% 120%, rgb(var(--c-primary) / .40), transparent 60%), linear-gradient(135deg, rgb(var(--c-surface)), rgb(var(--c-bg)));"></div>
      <div *ngIf="!image || failed" class="absolute inset-0 -z-10 opacity-[.07]" style="background-image: radial-gradient(circle at 1px 1px, #fff 1px, transparent 0); background-size: 18px 18px;"></div>
      <!-- darkness chosen by the administrator + a fixed reading scrim, so text is legible on any photo -->
      <div *ngIf="image && !failed" class="absolute inset-0 -z-10 bg-navy" [style.opacity]="theme!.hero.overlay / 100"></div>
      <div class="absolute inset-0 -z-10 bg-gradient-to-r from-navy/85 via-navy/45 to-transparent"></div>

      <button type="button" (click)="toggle()" class="absolute top-2 right-2 z-10 icon-btn !w-9 !h-9 bg-navy/50 hover:bg-navy/80" [attr.aria-label]="collapsed ? 'Expand the banner' : 'Collapse the banner'" [attr.aria-expanded]="!collapsed">
        <app-icon [name]="collapsed ? 'chevron-down' : 'chevron-up'" [size]="16"></app-icon>
      </button>

      <div class="px-5 sm:px-8 flex flex-col justify-center" [class.py-3]="collapsed" [class.py-7]="!collapsed" [class.sm:py-9]="!collapsed" [class.min-h-[168px]]="!collapsed" [class.sm:min-h-[200px]]="!collapsed">
        <p class="flex items-center gap-3 text-[11px] sm:text-xs font-semibold tracking-[0.28em] text-gold-light uppercase">{{ theme!.hero.eyebrow }}<span class="hidden sm:block h-px w-24 bg-gold-light/60"></span></p>
        <h2 class="font-display font-bold text-white leading-tight mt-1" [ngClass]="collapsed ? 'text-xl' : 'text-2xl sm:text-4xl'" style="text-shadow: 0 2px 12px rgba(0,0,0,.45)">
          {{ head }}<span *ngIf="last" class="text-gold-light"> {{ last }}</span>
        </h2>
        <ng-container *ngIf="!collapsed">
          <p *ngIf="theme!.hero.subtitle" class="mt-2 text-sm sm:text-base text-white/90 max-w-2xl">{{ theme!.hero.subtitle }}</p>
          <p *ngIf="theme!.hero.description" class="mt-1.5 text-xs sm:text-sm text-white/75 max-w-2xl">{{ theme!.hero.description }}</p>
        </ng-container>
      </div>
    </section>
  `
})
export class DepartmentHeroComponent implements OnChanges {
  @Input() theme: ResolvedTheme | null = null;
  @Input() slug = '';
  collapsed = false;
  failed = false;
  head = ''; last = ''; image = ''; position = '50% 50%';

  ngOnChanges(): void {
    const t = this.theme; if (!t) return;
    const words = t.hero.title.trim().split(/\s+/);
    this.last = words.length > 1 ? words.pop()! : '';
    this.head = words.join(' ');
    this.image = t.hero.imageUrl || (t.background.scope === 'hero' && t.background.type === 'image' ? t.background.imageUrl : '');
    this.position = t.hero.imageUrl ? t.hero.position : t.background.position;
    try { this.collapsed = localStorage.getItem('ct_hero_collapsed_' + this.slug) === '1'; } catch { /* ignore */ }
  }

  toggle(): void {
    this.collapsed = !this.collapsed;
    try { localStorage.setItem('ct_hero_collapsed_' + this.slug, this.collapsed ? '1' : '0'); } catch { /* ignore */ }
  }
}
