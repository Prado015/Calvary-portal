import { Component, HostListener, Input, Output, EventEmitter, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DepartmentStore } from '../../core/services/department-store.service';
import { AuthService } from '../../core/services/auth.service';
import { PermissionsService } from '../../core/services/permissions.service';
import { DepartmentAppearance, DepartmentService } from '../../core/services/department.service';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import { THEME_PRESETS, resolveTheme } from '../../core/utils/department-theme';
import { optimizeImage } from '../../core/utils/image-optimize';
import { DepartmentHeroComponent } from '../../shared/components/department-hero/department-hero.component';
import { PortalBackgroundComponent } from '../../shared/components/portal-background/portal-background.component';
import { ConfirmationModalComponent } from '../../shared/components/modals/confirmation-modal.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

type Kind = 'logo' | 'background' | 'hero';

// A colour picker + hex box. Empty = "use the preset's colour".
@Component({
  selector: 'app-color-field',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div>
      <label class="lbl" [for]="inputId">{{ label }}</label>
      <div class="flex items-center gap-2">
        <input type="color" [value]="value || fallback" (input)="changed.emit($any($event.target).value.toUpperCase())" class="w-11 h-11 rounded-lg border border-brand-border bg-transparent p-1 cursor-pointer" [attr.aria-label]="label + ' picker'" />
        <input [id]="inputId" [ngModel]="value" (ngModelChange)="onText($event)" [placeholder]="fallback" maxlength="7" class="inp flex-1 uppercase" />
        <button type="button" *ngIf="value" (click)="changed.emit('')" class="text-xs text-gold-light hover:underline min-h-[44px] px-1" [attr.aria-label]="'Use the preset ' + label.toLowerCase()">Preset</button>
      </div>
      <p *ngIf="bad" class="text-brand-error text-xs mt-1" role="alert">Use a colour like {{ fallback }}.</p>
    </div>
  `,
  styles: [`.lbl{display:block;font-size:11px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:rgb(var(--c-accent-light));margin-bottom:.3rem}
    .inp{background:rgb(var(--c-input));border:1px solid rgba(255,255,255,.1);border-radius:.6rem;min-height:44px;padding:0 .75rem;font-size:.85rem;color:rgb(var(--c-text));outline:none}.inp:focus{border-color:rgb(var(--c-accent-light)/.6)}`]
})
export class ColorFieldComponent {
  @Input() label = ''; @Input() value = ''; @Input() fallback = '#000000'; @Input() inputId = '';
  @Output() changed = new EventEmitter<string>();
  bad = false;
  onText(v: string): void {
    const t = (v || '').trim(); this.bad = !!t && !/^#[0-9a-fA-F]{6}$/.test(t);
    if (!this.bad) this.changed.emit(t.toUpperCase());
  }
}

interface Draft {
  themePreset: DepartmentAppearance['themePreset'];
  primaryColor: string; accentColor: string; backgroundColor: string; surfaceColor: string; tagline: string;
  bg: { type: DepartmentAppearance['background']['type']; color: string; gradientPreset: DepartmentAppearance['background']['gradientPreset']; x: number; y: number; size: 'cover' | 'contain' | 'auto'; overlayOpacity: number; blur: number; scope: DepartmentAppearance['background']['scope'] };
  hero: { enabled: boolean; title: string; subtitle: string; description: string; x: number; y: number; overlayOpacity: number };
}
interface Staged { file: Blob; url: string; }

const pos = (p: string): [number, number] => { const [x, y] = (p || '50% 50%').split(' ').map((v) => parseInt(v, 10)); return [isNaN(x) ? 50 : x, isNaN(y) ? 50 : y]; };

@Component({
  selector: 'app-appearance-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ColorFieldComponent, DepartmentHeroComponent, PortalBackgroundComponent, ConfirmationModalComponent, IconComponent],
  template: `
    <div class="max-w-[1500px] mx-auto">
      <nav class="text-xs text-brand-muted mb-2" aria-label="Breadcrumb"><a [routerLink]="['/portal', store.department()?.slug, 'settings']" class="hover:text-gold-light">Settings</a> <span aria-hidden="true">›</span> <span class="text-white">Appearance &amp; Branding</span></nav>
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div><h1 class="text-xl font-bold text-white">Appearance &amp; Branding</h1><p class="text-sm text-brand-muted">Changes only affect <strong class="text-white">{{ store.department()?.name }}</strong> and apply for everyone in it once saved.</p></div>
        <p *ngIf="dirty()" class="text-xs text-gold-light border border-gold/40 rounded-full px-3 py-1" role="status">● Unsaved changes</p>
      </div>

      <p *ngIf="!allowed()" class="rounded-xl border border-brand-border bg-navy-card p-6 text-sm text-brand-muted">Only administrators of this department can change its appearance.</p>

      <div *ngIf="allowed() && store.department()" class="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,520px)] gap-5 items-start">
        <div class="space-y-4 min-w-0">

          <!-- General branding -->
          <section class="card" aria-labelledby="s-brand"><h2 id="s-brand" class="h2">General Branding</h2>
            <div class="flex items-center gap-4 mb-4">
              <div class="w-16 h-16 rounded-xl overflow-hidden bg-gold-btn text-navy flex items-center justify-center font-bold">
                <img *ngIf="logoUrl()" [src]="logoUrl()" alt="Department logo" class="w-full h-full object-cover" /><span *ngIf="!logoUrl()">{{ theme().initials }}</span></div>
              <div class="flex flex-wrap gap-2">
                <label class="btn-ghost cursor-pointer focus-within:ring-2 focus-within:ring-gold-light"><app-icon name="upload" [size]="15"></app-icon>{{ logoUrl() ? 'Replace logo' : 'Upload logo' }}<input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="pick('logo', $event)" /></label>
                <button *ngIf="logoUrl()" type="button" class="btn-ghost" (click)="removeImage('logo')"><app-icon name="trash-2" [size]="15"></app-icon>Remove</button>
              </div>
            </div>
            <label class="lbl" for="f-tag">Ministry tagline (shown at the bottom of the sidebar)</label>
            <input id="f-tag" class="inp w-full" maxlength="80" [ngModel]="d().tagline" (ngModelChange)="patch({ tagline: $event })" placeholder="It's All About Jesus." />
            <p class="hint">Department name: {{ store.department()?.name }} (renamed by a system administrator in Departments).</p>
          </section>

          <!-- Portal appearance -->
          <section class="card" aria-labelledby="s-theme"><h2 id="s-theme" class="h2">Portal Appearance</h2>
            <label class="lbl" for="f-preset">Theme preset</label>
            <select id="f-preset" class="inp w-full mb-4" [ngModel]="d().themePreset" (ngModelChange)="patch({ themePreset: $event })">
              <option value="default">Department default (automatic)</option><option *ngFor="let p of presets" [value]="p.key">{{ p.label }}</option><option value="custom">Custom (my own colours)</option></select>
            <div class="grid sm:grid-cols-2 gap-4">
              <app-color-field inputId="c-pri" label="Primary colour" [value]="d().primaryColor" [fallback]="base().primary" (changed)="patch({ primaryColor: $event })"></app-color-field>
              <app-color-field inputId="c-acc" label="Accent colour" [value]="d().accentColor" [fallback]="base().accent" (changed)="patch({ accentColor: $event })"></app-color-field>
              <app-color-field inputId="c-bg" label="Background colour" [value]="d().backgroundColor" [fallback]="base().background" (changed)="patch({ backgroundColor: $event })"></app-color-field>
              <app-color-field inputId="c-sf" label="Card colour" [value]="d().surfaceColor" [fallback]="base().surface" (changed)="patch({ surfaceColor: $event })"></app-color-field>
            </div>
            <p class="hint">Very light backgrounds are darkened automatically and very dark accents lightened, so text always stays readable. The portal uses a dark theme.</p>
          </section>

          <!-- Background -->
          <section class="card" aria-labelledby="s-bg"><h2 id="s-bg" class="h2">Background</h2>
            <fieldset class="mb-4"><legend class="lbl">Background type</legend>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label *ngFor="let t of bgTypes" class="seg" [class.seg-on]="d().bg.type === t.v"><input type="radio" class="sr-only" name="bgtype" [value]="t.v" [ngModel]="d().bg.type" (ngModelChange)="patchBg({ type: $event })" />{{ t.l }}</label>
              </div></fieldset>

            <div *ngIf="d().bg.type === 'image'" class="space-y-4">
              <div class="flex flex-wrap items-center gap-3">
                <div class="w-28 h-16 rounded-lg border border-brand-border bg-navy-input bg-cover bg-center" [style.background-image]="bgUrl() ? 'url(' + bgUrl() + ')' : 'none'"></div>
                <label class="btn-ghost cursor-pointer focus-within:ring-2 focus-within:ring-gold-light"><app-icon name="upload" [size]="15"></app-icon>{{ bgUrl() ? 'Replace image' : 'Upload image' }}<input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="pick('background', $event)" /></label>
                <button *ngIf="bgUrl()" type="button" class="btn-ghost" (click)="removeImage('background')"><app-icon name="trash-2" [size]="15"></app-icon>Remove</button>
              </div>
              <p class="hint">JPG, PNG or WebP. Pictures are shrunk to a fast-loading size before upload. If the image can't load, the default theme is shown instead.</p>
              <div class="grid sm:grid-cols-2 gap-4">
                <div><label class="lbl" for="bg-x">Horizontal position · {{ d().bg.x }}%</label><input id="bg-x" type="range" min="0" max="100" class="w-full accent-gold" [ngModel]="d().bg.x" (ngModelChange)="patchBg({ x: +$event })" /></div>
                <div><label class="lbl" for="bg-y">Vertical position · {{ d().bg.y }}%</label><input id="bg-y" type="range" min="0" max="100" class="w-full accent-gold" [ngModel]="d().bg.y" (ngModelChange)="patchBg({ y: +$event })" /></div>
                <div><label class="lbl" for="bg-size">Size</label><select id="bg-size" class="inp w-full" [ngModel]="d().bg.size" (ngModelChange)="patchBg({ size: $event })"><option value="cover">Cover (fill)</option><option value="contain">Fit (whole image)</option><option value="auto">Original size</option></select></div>
                <div><label class="lbl" for="bg-blur">Blur · {{ d().bg.blur }}px</label><input id="bg-blur" type="range" min="0" max="20" class="w-full accent-gold" [ngModel]="d().bg.blur" (ngModelChange)="patchBg({ blur: +$event })" /></div>
                <div class="sm:col-span-2"><label class="lbl" for="bg-ov">Darkness overlay · {{ d().bg.overlayOpacity }}%</label><input id="bg-ov" type="range" min="0" max="90" class="w-full accent-gold" [ngModel]="d().bg.overlayOpacity" (ngModelChange)="patchBg({ overlayOpacity: +$event })" /></div>
              </div>
            </div>
            <app-color-field *ngIf="d().bg.type === 'color'" inputId="bg-col" label="Solid background colour" [value]="d().bg.color" [fallback]="base().background" (changed)="patchBg({ color: $event })"></app-color-field>
            <div *ngIf="d().bg.type === 'gradient'"><label class="lbl" for="bg-grad">Gradient</label>
              <select id="bg-grad" class="inp w-full sm:w-64" [ngModel]="d().bg.gradientPreset" (ngModelChange)="patchBg({ gradientPreset: $event })"><option value="dusk">Dusk</option><option value="dawn">Dawn</option><option value="forest">Forest</option><option value="ember">Ember</option></select></div>

            <div *ngIf="d().bg.type !== 'default'" class="mt-4"><label class="lbl" for="bg-scope">Apply the background to</label>
              <select id="bg-scope" class="inp w-full sm:w-72" [ngModel]="d().bg.scope" (ngModelChange)="patchBg({ scope: $event })">
                <option value="dashboard">Dashboard only</option><option value="portal">Entire department portal</option><option value="sidebar">Sidebar only</option><option value="hero">Hero banner only</option></select></div>
          </section>

          <!-- Hero -->
          <section class="card" aria-labelledby="s-hero"><h2 id="s-hero" class="h2">Hero Banner</h2>
            <label class="flex items-center justify-between text-sm text-white mb-4 cursor-pointer">Show the banner on the dashboard
              <input type="checkbox" class="accent-gold w-5 h-5" [ngModel]="d().hero.enabled" (ngModelChange)="patchHero({ enabled: $event })" /></label>
            <div class="grid sm:grid-cols-2 gap-4">
              <div><label class="lbl" for="h-title">Banner title</label><input id="h-title" class="inp w-full" maxlength="100" [ngModel]="d().hero.title" (ngModelChange)="patchHero({ title: $event })" [placeholder]="base().heroTitle || store.department()?.name" /></div>
              <div><label class="lbl" for="h-sub">Banner subtitle</label><input id="h-sub" class="inp w-full" maxlength="140" [ngModel]="d().hero.subtitle" (ngModelChange)="patchHero({ subtitle: $event })" [placeholder]="base().heroSubtitle" /></div>
              <div class="sm:col-span-2"><label class="lbl" for="h-desc">Short description</label><textarea id="h-desc" rows="2" class="inp w-full !py-3" maxlength="300" [ngModel]="d().hero.description" (ngModelChange)="patchHero({ description: $event })"></textarea></div>
            </div>
            <div class="flex flex-wrap items-center gap-3 mt-4">
              <div class="w-28 h-16 rounded-lg border border-brand-border bg-navy-input bg-cover bg-center" [style.background-image]="heroUrl() ? 'url(' + heroUrl() + ')' : 'none'"></div>
              <label class="btn-ghost cursor-pointer focus-within:ring-2 focus-within:ring-gold-light"><app-icon name="upload" [size]="15"></app-icon>{{ heroUrl() ? 'Replace banner image' : 'Upload banner image' }}<input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="pick('hero', $event)" /></label>
              <button *ngIf="heroUrl()" type="button" class="btn-ghost" (click)="removeImage('hero')"><app-icon name="trash-2" [size]="15"></app-icon>Remove</button>
            </div>
            <div *ngIf="heroUrl()" class="grid sm:grid-cols-2 gap-4 mt-4">
              <div><label class="lbl" for="h-x">Horizontal position · {{ d().hero.x }}%</label><input id="h-x" type="range" min="0" max="100" class="w-full accent-gold" [ngModel]="d().hero.x" (ngModelChange)="patchHero({ x: +$event })" /></div>
              <div><label class="lbl" for="h-y">Vertical position · {{ d().hero.y }}%</label><input id="h-y" type="range" min="0" max="100" class="w-full accent-gold" [ngModel]="d().hero.y" (ngModelChange)="patchHero({ y: +$event })" /></div>
              <div class="sm:col-span-2"><label class="lbl" for="h-ov">Banner darkness · {{ d().hero.overlayOpacity }}%</label><input id="h-ov" type="range" min="0" max="90" class="w-full accent-gold" [ngModel]="d().hero.overlayOpacity" (ngModelChange)="patchHero({ overlayOpacity: +$event })" /></div>
            </div>
            <p class="hint">With no banner image, a clean banner in the department colours is shown.</p>
          </section>

          <p *ngIf="error()" class="text-brand-error text-sm" role="alert">{{ error() }}</p>
          <div class="flex flex-wrap gap-3 sticky bottom-0 bg-navy/90 backdrop-blur py-3 -mx-1 px-1 border-t border-brand-border">
            <button type="button" class="btn-gold" (click)="save()" [disabled]="saving() || !dirty()">{{ saving() ? 'Saving…' : 'Save Changes' }}</button>
            <button type="button" class="btn-ghost" (click)="cancel()" [disabled]="saving() || !dirty()">Cancel Changes</button>
            <button type="button" class="btn-ghost ml-auto" (click)="confirmReset.set(true)" [disabled]="saving()"><app-icon name="undo" [size]="15"></app-icon>Reset to Department Default</button>
          </div>
        </div>

        <!-- Live preview -->
        <aside class="xl:sticky xl:top-2" aria-label="Live preview">
          <h2 class="h2 flex items-center gap-2"><app-icon name="eye" [size]="16"></app-icon>Live preview <span class="text-[11px] font-normal text-brand-muted">— not applied until you save · sample figures</span></h2>
          <div [ngStyle]="theme().vars" class="relative isolate overflow-hidden rounded-2xl border border-brand-border bg-navy text-brand-text flex h-[470px]">
            <app-portal-background [theme]="theme()" [hidden]="theme().background.scope !== 'portal' && theme().background.type !== 'default'"></app-portal-background>
            <div class="relative z-10 w-[104px] shrink-0 bg-navy-card/95 border-r border-brand-border p-2.5 flex flex-col overflow-hidden">
              <app-portal-background [theme]="theme()" [hidden]="theme().background.scope !== 'sidebar'"></app-portal-background>
              <div class="relative z-10 flex flex-col h-full">
                <div class="flex items-center gap-1.5 mb-3"><span class="w-7 h-7 rounded-md overflow-hidden bg-gold-btn text-navy text-[10px] font-bold flex items-center justify-center shrink-0"><img *ngIf="logoUrl()" [src]="logoUrl()" alt="" class="w-full h-full object-cover" /><span *ngIf="!logoUrl()">{{ theme().initials }}</span></span><span class="text-[8px] leading-tight text-white font-bold">Calvary Tabernacle</span></div>
                <span class="rounded-md bg-gold-btn text-navy text-[9px] font-semibold px-2 py-1.5 mb-1">Dashboard</span>
                <span *ngFor="let n of ['Members','Visitors','Cellgroups','Attendance']" class="text-[9px] text-brand-text/80 px-2 py-1.5">{{ n }}</span>
                <span class="mt-auto text-center font-display italic text-[9px] text-gold-light leading-tight">{{ theme().tagline }}</span>
              </div>
            </div>
            <div class="relative z-10 flex-1 min-w-0 p-3 overflow-hidden">
              <app-portal-background [theme]="theme()" [hidden]="theme().background.scope !== 'dashboard' || theme().background.type === 'default'"></app-portal-background>
              <div class="relative z-10 origin-top-left" style="transform: scale(.62); width: 161%;">
                <app-department-hero [theme]="theme()" slug="preview"></app-department-hero>
                <p *ngIf="!theme().hero.enabled" class="text-xs text-brand-muted mb-3">The banner is hidden on this dashboard.</p>
                <div class="grid grid-cols-3 gap-2 mb-3">
                  <div *ngFor="let s of [['Total Members','bg-purple-500/70'],['Active Members','bg-brand-green/70'],['Visitors Today','bg-primary/70']]" class="rounded-xl border border-brand-border bg-navy-card/90 p-2.5 flex items-center gap-2"><span class="w-8 h-8 rounded-lg" [ngClass]="s[1]"></span><span><span class="block text-[10px] text-brand-muted">{{ s[0] }}</span><span class="block text-lg font-bold text-white">12</span></span></div>
                </div>
                <div class="rounded-xl border border-brand-border bg-navy-card/90 p-3"><p class="text-xs font-semibold text-white mb-2">Attendance Overview</p>
                  <svg viewBox="0 0 300 70" class="w-full"><path d="M0 50 L60 36 L120 44 L180 24 L240 30 L300 14 L300 70 L0 70Z" style="fill: rgb(var(--c-accent-light) / .25)"/><path d="M0 50 L60 36 L120 44 L180 24 L240 30 L300 14" fill="none" style="stroke: rgb(var(--c-accent-light))" stroke-width="2.5"/></svg></div>
                <div class="mt-3 flex gap-2"><span class="rounded-lg bg-gold-btn text-navy text-[11px] font-semibold px-3 py-1.5">Primary action</span><span class="rounded-lg border border-brand-border text-[11px] px-3 py-1.5">Secondary</span></div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>

    <app-confirmation-modal [open]="confirmReset()" title="Reset to department default?" message="This removes this department's custom colours, background, banner and logo and returns to its preset look. It affects everyone in the department."
      confirmLabel="Reset" [danger]="true" (confirmed)="doReset()" (cancelled)="confirmReset.set(false)"></app-confirmation-modal>
  `,
  styles: [`
    .card{ background:rgb(var(--c-surface)/.92); border:1px solid rgba(255,255,255,.08); border-radius:1rem; padding:1.25rem; }
    .h2{ font-size:.9rem; font-weight:600; color:#fff; margin-bottom:.9rem; }
    .lbl{display:block;font-size:11px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:rgb(var(--c-accent-light));margin-bottom:.3rem}
    .hint{font-size:.72rem;color:rgb(var(--c-muted));margin-top:.5rem}
    .inp{background:rgb(var(--c-input));border:1px solid rgba(255,255,255,.1);border-radius:.6rem;min-height:44px;padding:0 .75rem;font-size:.85rem;color:rgb(var(--c-text));outline:none}.inp:focus{border-color:rgb(var(--c-accent-light)/.6)}
    .seg{display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:.6rem;border:1px solid rgba(255,255,255,.1);font-size:.8rem;color:rgb(var(--c-text));cursor:pointer;text-align:center;padding:0 .5rem}
    .seg-on{background:rgb(var(--c-accent)/.2);border-color:rgb(var(--c-accent-light));color:rgb(var(--c-accent-light));font-weight:600}.seg:focus-within{outline:2px solid rgb(var(--c-accent-light));outline-offset:2px}
    .btn-ghost,.btn-gold{display:inline-flex;align-items:center;gap:.45rem;min-height:44px;padding:0 1.1rem;border-radius:.7rem;font-size:.85rem;font-weight:600}
    .btn-ghost{background:rgb(var(--c-input));border:1px solid rgba(255,255,255,.1);color:rgb(var(--c-text))}.btn-ghost:hover:not(:disabled){border-color:rgb(var(--c-accent-light)/.5)}
    .btn-gold{color:#0d1525;background:var(--accent-gradient)}.btn-gold:disabled,.btn-ghost:disabled{opacity:.5}
    .btn-ghost:focus-visible,.btn-gold:focus-visible{outline:2px solid rgb(var(--c-accent-light));outline-offset:2px}
  `]
})
export class AppearanceSettingsComponent implements HasUnsavedChanges {
  store = inject(DepartmentStore);
  private auth = inject(AuthService);
  private perms = inject(PermissionsService);
  private api = inject(DepartmentService);

  presets = Object.values(THEME_PRESETS);
  bgTypes = [{ v: 'default', l: 'Department theme' }, { v: 'image', l: 'Image' }, { v: 'color', l: 'Solid colour' }, { v: 'gradient', l: 'Gradient' }];

  d = signal<Draft>(this.blank());
  private savedSnapshot = '';
  staged: Partial<Record<Kind, Staged>> = {};
  removed: Record<Kind, boolean> = { logo: false, background: false, hero: false };
  private stagedTick = signal(0);
  saving = signal(false);
  error = signal('');
  confirmReset = signal(false);

  allowed = computed(() => {
    const u = this.auth.user(); const dept = this.store.department();
    if (!u || !dept) return false;
    if (this.perms.isSystemAdmin(u)) return true;
    const own = (u.department as any)?._id || (u.department as any)?.id;
    return u.role === 'usher_secretary' && !!own && String(own) === String(dept._id);
  });

  constructor() {
    // Fill the form as soon as the department has loaded.
    const wait = setInterval(() => { if (this.store.department()) { this.load(); clearInterval(wait); } }, 50);
  }

  private blank(): Draft {
    return { themePreset: 'default', primaryColor: '', accentColor: '', backgroundColor: '', surfaceColor: '', tagline: '',
      bg: { type: 'default', color: '', gradientPreset: 'dusk', x: 50, y: 50, size: 'cover', overlayOpacity: 65, blur: 0, scope: 'dashboard' },
      hero: { enabled: true, title: '', subtitle: '', description: '', x: 50, y: 50, overlayOpacity: 50 } };
  }

  private fromServer(): Draft {
    const a: any = this.store.department()?.appearance || {}; const b = a.background || {}; const h = a.hero || {};
    const [bx, by] = pos(b.position); const [hx, hy] = pos(h.position);
    return { themePreset: a.themePreset || 'default', primaryColor: a.primaryColor || '', accentColor: a.accentColor || '', backgroundColor: a.backgroundColor || '', surfaceColor: a.surfaceColor || '', tagline: a.tagline || '',
      bg: { type: b.type || 'default', color: b.color || '', gradientPreset: b.gradientPreset && b.gradientPreset !== 'default' ? b.gradientPreset : 'dusk', x: bx, y: by, size: b.size || 'cover', overlayOpacity: b.overlayOpacity ?? 65, blur: b.blur ?? 0, scope: b.scope || 'dashboard' },
      hero: { enabled: h.enabled !== false, title: h.title || '', subtitle: h.subtitle || '', description: h.description || '', x: hx, y: hy, overlayOpacity: h.overlayOpacity ?? 50 } };
  }

  private load(): void {
    this.clearStaged();
    this.d.set(this.fromServer());
    this.savedSnapshot = JSON.stringify(this.d());
  }

  // ───── draft editing ─────
  patch(p: Partial<Draft>): void { this.d.update((x) => ({ ...x, ...p })); }
  patchBg(p: Partial<Draft['bg']>): void { this.d.update((x) => ({ ...x, bg: { ...x.bg, ...p } })); }
  patchHero(p: Partial<Draft['hero']>): void { this.d.update((x) => ({ ...x, hero: { ...x.hero, ...p } })); }

  dirty = computed(() => { this.stagedTick(); return JSON.stringify(this.d()) !== this.savedSnapshot || Object.keys(this.staged).length > 0 || Object.values(this.removed).some(Boolean); });
  base = computed(() => { const t = resolveTheme({ name: this.store.department()?.name || '', slug: this.store.department()?.slug || '', appearance: { themePreset: this.d().themePreset } }); return { ...t.preset, primary: t.preset.primary, accent: t.preset.accent, background: t.preset.background, surface: t.preset.surface, heroTitle: t.preset.heroTitle, heroSubtitle: t.preset.heroSubtitle }; });

  // image urls as they would look after saving (staged picks show immediately in the preview)
  logoUrl = computed(() => { this.stagedTick(); return this.staged.logo?.url ?? (this.removed.logo ? '' : this.store.department()?.appearance?.logoUrl || ''); });
  bgUrl = computed(() => { this.stagedTick(); return this.staged.background?.url ?? (this.removed.background ? '' : this.store.department()?.appearance?.background?.imageUrl || ''); });
  heroUrl = computed(() => { this.stagedTick(); return this.staged.hero?.url ?? (this.removed.hero ? '' : this.store.department()?.appearance?.hero?.imageUrl || ''); });

  theme = computed(() => {
    const dept = this.store.department(); const d = this.d();
    return resolveTheme({ name: dept?.name || 'Department', slug: dept?.slug || '', description: dept?.description, appearance: {
      themePreset: d.themePreset, primaryColor: d.primaryColor, accentColor: d.accentColor, backgroundColor: d.backgroundColor, surfaceColor: d.surfaceColor,
      logoUrl: this.logoUrl(), tagline: d.tagline,
      background: { type: d.bg.type, imageUrl: this.bgUrl(), color: d.bg.color, gradientPreset: d.bg.gradientPreset, position: `${d.bg.x}% ${d.bg.y}%`, size: d.bg.size, overlayOpacity: d.bg.overlayOpacity, blur: d.bg.blur, scope: d.bg.scope },
      hero: { enabled: d.hero.enabled, title: d.hero.title, subtitle: d.hero.subtitle, description: d.hero.description, imageUrl: this.heroUrl(), position: `${d.hero.x}% ${d.hero.y}%`, overlayOpacity: d.hero.overlayOpacity }
    } as any });
  });

  // ───── images ─────
  async pick(kind: Kind, e: Event): Promise<void> {
    const input = e.target as HTMLInputElement; const file = input.files?.[0]; input.value = '';
    if (!file) return;
    this.error.set('');
    try {
      const blob = kind === 'logo' ? await optimizeImage(file, 512, 512, 0.9) : await optimizeImage(file, 1920, 1080, 0.82);
      if (blob.size > (kind === 'logo' ? 1024 * 1024 : 5 * 1024 * 1024)) { this.error.set(kind === 'logo' ? 'That logo is still over 1 MB after shrinking. Please use a simpler image.' : 'That image is still over 5 MB after shrinking. Please use a smaller one.'); return; }
      if (this.staged[kind]) URL.revokeObjectURL(this.staged[kind]!.url);
      this.staged[kind] = { file: blob, url: URL.createObjectURL(blob) };
      this.removed[kind] = false;
      if (kind === 'background') this.patchBg({ type: 'image' });
      this.stagedTick.update((n) => n + 1);
    } catch (err: any) { this.error.set(err?.message || 'Could not use that image.'); }
  }

  removeImage(kind: Kind): void {
    if (this.staged[kind]) { URL.revokeObjectURL(this.staged[kind]!.url); delete this.staged[kind]; }
    const had = kind === 'logo' ? this.store.department()?.appearance?.logoUrl : kind === 'background' ? this.store.department()?.appearance?.background?.imageUrl : this.store.department()?.appearance?.hero?.imageUrl;
    this.removed[kind] = !!had;
    this.stagedTick.update((n) => n + 1);
  }

  private clearStaged(): void {
    (Object.keys(this.staged) as Kind[]).forEach((k) => URL.revokeObjectURL(this.staged[k]!.url));
    this.staged = {}; this.removed = { logo: false, background: false, hero: false }; this.stagedTick.update((n) => n + 1);
  }

  // ───── save / cancel / reset ─────
  async save(): Promise<void> {
    const dept = this.store.department(); if (!dept) return;
    const d = this.d(); this.saving.set(true); this.error.set('');
    try {
      let latest = dept;
      for (const kind of ['logo', 'background', 'hero'] as Kind[]) {
        if (this.staged[kind]) latest = await this.api.uploadImage(dept._id, kind, this.staged[kind]!.file).toPromise() as any;
        else if (this.removed[kind]) latest = await this.api.deleteImage(dept._id, kind).toPromise() as any;
      }
      latest = await this.api.saveAppearance(dept._id, {
        themePreset: d.themePreset, primaryColor: d.primaryColor, accentColor: d.accentColor, backgroundColor: d.backgroundColor, surfaceColor: d.surfaceColor, tagline: d.tagline,
        background: { type: d.bg.type === 'image' && !this.bgUrl() ? 'default' : d.bg.type, color: d.bg.color, gradientPreset: d.bg.gradientPreset, position: `${d.bg.x}% ${d.bg.y}%`, size: d.bg.size, overlayOpacity: d.bg.overlayOpacity, blur: d.bg.blur, scope: d.bg.scope },
        hero: { enabled: d.hero.enabled, title: d.hero.title, subtitle: d.hero.subtitle, description: d.hero.description, position: `${d.hero.x}% ${d.hero.y}%`, overlayOpacity: d.hero.overlayOpacity }
      }).toPromise() as any;
      this.store.replace(latest);   // the whole portal restyles at once
      this.load();
    } catch (e: any) { this.error.set(e?.error?.message || 'Could not save the changes. Please try again.'); }
    finally { this.saving.set(false); }
  }

  cancel(): void { this.load(); this.error.set(''); }

  async doReset(): Promise<void> {
    const dept = this.store.department(); if (!dept) return;
    this.confirmReset.set(false); this.saving.set(true); this.error.set('');
    try { const fresh = await this.api.saveAppearance(dept._id, { reset: true }).toPromise() as any; this.store.replace(fresh); this.load(); }
    catch (e: any) { this.error.set(e?.error?.message || 'Could not reset.'); }
    finally { this.saving.set(false); }
  }

  // ───── leaving the page ─────
  canLeave(): boolean { return !this.dirty() || confirm('You have unsaved appearance changes. Leave without saving?'); }
  @HostListener('window:beforeunload', ['$event']) warn(e: BeforeUnloadEvent): void { if (this.dirty()) { e.preventDefault(); e.returnValue = ''; } }
}
