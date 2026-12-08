import { Component, ElementRef, ViewChild, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Observable, concatMap, of } from 'rxjs';
import { CellgroupWorkspaceStore } from '../../../core/services/cellgroup-workspace.store';
import { CellgroupAppearance, CellgroupReportService } from '../../../core/services/cellgroup-report.service';
import { DEFAULT_APPEARANCE, PRESET_BACKGROUNDS, backgroundUrl } from '../../../core/utils/cellgroup-stats';
import { IconComponent } from '../icon/icon.component';

type Source = 'default' | 'preset' | 'custom' | 'none';
interface Draft {
  source: Source; preset: string; customUrl: string; pendingFile: File | null; pendingUrl: string;
  x: number; y: number; size: 'cover' | 'contain' | 'auto'; overlayEnabled: boolean; overlayOpacity: number; blur: number;
}
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Right-hand drawer for the header background. Everything is previewed live in the real header (and the small preview here),
// but nothing is saved until "Save Changes". Settings belong to this one cellgroup only.
@Component({
  selector: 'app-background-customizer',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div *ngIf="store.backgroundDrawer()" class="fixed inset-0 z-[60] print:hidden">
      <div class="absolute inset-0 bg-black/60" (click)="cancel()"></div>
      <aside #panel tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="bg-title"
             class="absolute inset-y-0 right-0 w-full sm:w-[440px] bg-navy-card border-l border-brand-border flex flex-col shadow-2xl focus:outline-none">
        <header class="shrink-0 flex items-center justify-between px-5 h-14 border-b border-brand-border">
          <h2 id="bg-title" class="text-white font-semibold">Change Background</h2>
          <button type="button" class="icon-btn -mr-2" (click)="cancel()" aria-label="Close"><app-icon name="x" [size]="20"></app-icon></button>
        </header>

        <div class="flex-1 overflow-y-auto p-5 space-y-6">
          <!-- current / live preview -->
          <section>
            <h3 class="label">Preview</h3>
            <div class="relative h-32 rounded-lg overflow-hidden border border-brand-border bg-[#0b1a33] isolate">
              <div class="absolute inset-0 -z-10 bg-no-repeat" [style.background-image]="previewUrl() ? 'url(' + previewUrl() + ')' : 'none'"
                   [style.background-size]="d().size" [style.background-position]="d().x + '% ' + d().y + '%'"
                   [style.filter]="d().blur ? 'blur(' + d().blur + 'px)' : 'none'" [style.transform]="d().blur ? 'scale(1.06)' : 'none'"></div>
              <div class="absolute inset-0 -z-10 bg-[#071321]" [style.opacity]="d().overlayEnabled ? d().overlayOpacity / 100 : 0"></div>
              <div class="absolute inset-0 -z-10 bg-gradient-to-r from-[#071321]/85 via-[#071321]/45 to-transparent"></div>
              <p class="absolute left-4 bottom-3 font-display text-xl font-bold text-white">{{ store.report()?.cellgroup?.name }}</p>
            </div>
          </section>

          <!-- presets -->
          <section>
            <h3 class="label">Preset backgrounds</h3>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" *ngFor="let p of presets" (click)="pickPreset(p.id)" [attr.aria-pressed]="d().source === 'preset' && d().preset === p.id"
                      class="relative h-16 rounded-lg overflow-hidden border-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
                      [ngClass]="d().source === 'preset' && d().preset === p.id ? 'border-gold-light' : 'border-brand-border hover:border-gold/50'"
                      [style.background-image]="'url(' + p.url + ')'" style="background-size:cover;background-position:center">
                <span class="absolute inset-x-0 bottom-0 bg-black/60 text-[11px] text-white px-2 py-1">{{ p.label }}</span>
              </button>
            </div>
          </section>

          <!-- upload -->
          <section>
            <h3 class="label">Custom image</h3>
            <label class="flex flex-col items-center justify-center gap-1 h-28 rounded-lg border-2 border-dashed text-center cursor-pointer px-3 transition-colors focus-within:ring-2 focus-within:ring-gold-light"
                   [ngClass]="dragging() ? 'border-gold-light bg-gold/10' : 'border-brand-border hover:border-gold/50'"
                   (dragover)="$event.preventDefault(); dragging.set(true)" (dragleave)="dragging.set(false)" (drop)="onDrop($event)">
              <app-icon name="upload" [size]="22" extraClass="text-gold-light"></app-icon>
              <span class="text-sm text-white">Drop an image here or <span class="text-gold-light underline">browse</span></span>
              <span class="text-[11px] text-brand-muted">JPG, PNG or WEBP · up to 5 MB</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" (change)="onFile($event)" />
            </label>
            <p *ngIf="fileError()" class="text-brand-error text-xs mt-2" role="alert">{{ fileError() }}</p>
            <p *ngIf="d().pendingFile" class="text-xs text-brand-muted mt-2">Selected: {{ d().pendingFile!.name }} — saved when you press Save Changes.</p>
          </section>

          <!-- display -->
          <section class="space-y-4">
            <h3 class="label">Display</h3>
            <fieldset>
              <legend class="text-xs text-brand-muted mb-1.5">Display mode</legend>
              <div class="grid grid-cols-3 gap-2">
                <label *ngFor="let m of modes" class="seg" [ngClass]="d().size === m.value ? 'seg-on' : ''">
                  <input type="radio" class="sr-only" name="bgsize" [value]="m.value" [ngModel]="d().size" (ngModelChange)="patch({ size: $event })" />{{ m.label }}
                </label>
              </div>
            </fieldset>
            <div>
              <label class="text-xs text-brand-muted flex justify-between" for="bgx">Horizontal position <span>{{ d().x }}%</span></label>
              <input id="bgx" type="range" min="0" max="100" class="w-full accent-gold" [ngModel]="d().x" (ngModelChange)="patch({ x: +$event })" />
              <label class="text-xs text-brand-muted flex justify-between mt-2" for="bgy">Vertical position <span>{{ d().y }}%</span></label>
              <input id="bgy" type="range" min="0" max="100" class="w-full accent-gold" [ngModel]="d().y" (ngModelChange)="patch({ y: +$event })" />
            </div>
            <label class="flex items-center justify-between text-sm text-white cursor-pointer">
              Dark overlay
              <input type="checkbox" class="accent-gold w-5 h-5" [ngModel]="d().overlayEnabled" (ngModelChange)="patch({ overlayEnabled: $event })" />
            </label>
            <div [class.opacity-50]="!d().overlayEnabled">
              <label class="text-xs text-brand-muted flex justify-between" for="bgo">Overlay opacity <span>{{ d().overlayOpacity }}%</span></label>
              <input id="bgo" type="range" min="0" max="90" class="w-full accent-gold" [disabled]="!d().overlayEnabled" [ngModel]="d().overlayOpacity" (ngModelChange)="patch({ overlayOpacity: +$event })" />
            </div>
            <div>
              <label class="text-xs text-brand-muted flex justify-between" for="bgb">Blur <span>{{ d().blur }}px</span></label>
              <input id="bgb" type="range" min="0" max="20" class="w-full accent-gold" [ngModel]="d().blur" (ngModelChange)="patch({ blur: +$event })" />
            </div>
          </section>

          <section class="flex flex-wrap gap-2">
            <button type="button" class="ghost-btn" (click)="removeBackground()" [disabled]="d().source === 'none'"><app-icon name="trash-2" [size]="14"></app-icon>Remove background</button>
            <button type="button" class="ghost-btn" (click)="restoreDefault()"><app-icon name="refresh" [size]="14"></app-icon>Restore Default</button>
          </section>
          <p *ngIf="saveError()" class="text-brand-error text-sm" role="alert">{{ saveError() }}</p>
        </div>

        <footer class="shrink-0 flex gap-3 p-4 border-t border-brand-border pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button type="button" class="ghost-btn flex-1 justify-center" (click)="cancel()">Cancel</button>
          <button type="button" class="gold-btn flex-1" (click)="save()" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save Changes' }}</button>
        </footer>
      </aside>
    </div>
  `,
  styles: [`
    .label { font-size: 11px; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; color: #e8b84b; margin-bottom: .5rem; }
    .seg { display:flex; align-items:center; justify-content:center; min-height:40px; border-radius:.6rem; border:1px solid rgba(255,255,255,.1); font-size:.8rem; color:#e0e8f5; cursor:pointer; }
    .seg-on { background:rgba(201,146,42,.2); border-color:#e8b84b; color:#e8b84b; font-weight:600; }
    .seg:focus-within { outline:2px solid #e8b84b; outline-offset:2px; }
    .ghost-btn { display:inline-flex; align-items:center; gap:.4rem; min-height:44px; padding:0 1rem; border-radius:.75rem; border:1px solid rgba(255,255,255,.1); background:#0d1a2e; color:#e0e8f5; font-size:.85rem; font-weight:500; }
    .ghost-btn:hover:not(:disabled) { border-color:rgba(232,184,75,.5); } .ghost-btn:disabled { opacity:.45; }
    .gold-btn { min-height:44px; border-radius:.75rem; font-weight:700; font-size:.875rem; color:#0d1525; background:linear-gradient(135deg,#e8b84b,#c9922a); } .gold-btn:disabled { opacity:.6; }
    .ghost-btn:focus-visible,.gold-btn:focus-visible { outline:2px solid #e8b84b; outline-offset:2px; }
  `]
})
export class BackgroundCustomizerComponent {
  store = inject(CellgroupWorkspaceStore);
  private api = inject(CellgroupReportService);
  @ViewChild('panel') panel?: ElementRef<HTMLElement>;

  presets = PRESET_BACKGROUNDS;
  modes = [{ value: 'cover', label: 'Cover' }, { value: 'contain', label: 'Fit' }, { value: 'auto', label: 'Center' }] as const;

  d = signal<Draft>(this.blank());
  dragging = signal(false);
  saving = signal(false);
  fileError = signal('');
  saveError = signal('');
  previewUrl = () => { const d = this.d(); return d.source === 'custom' ? d.pendingUrl || d.customUrl : d.source === 'preset' ? this.presets.find((p) => p.id === d.preset)?.url || '' : d.source === 'none' ? '' : this.presets[0].url; };

  constructor() {
    // Opening the drawer starts a fresh draft from what is saved; closing it throws the draft (and its live preview) away.
    effect(() => {
      const open = this.store.backgroundDrawer();
      untracked(() => {
        if (open) { this.start(); setTimeout(() => this.panel?.nativeElement.focus(), 0); }
        else this.discard();
      });
    });
    // Every change is pushed to the real header as a preview.
    effect(() => { const d = this.d(); if (untracked(() => this.store.backgroundDrawer())) this.store.previewAppearance.set(this.toAppearance(d)); }, { allowSignalWrites: true });
  }

  private blank(): Draft {
    return { source: 'default', preset: '', customUrl: '', pendingFile: null, pendingUrl: '', x: 50, y: 50, size: 'cover', overlayEnabled: true, overlayOpacity: 35, blur: 0 };
  }

  private start(): void {
    const a = { ...DEFAULT_APPEARANCE, ...(this.store.report()?.cellgroup.appearance || {}) };
    const [x, y] = a.backgroundPosition.split(' ').map((v) => parseInt(v, 10));
    this.d.set({
      source: a.backgroundImageUrl ? 'custom' : a.backgroundPreset === 'none' ? 'none' : a.backgroundPreset ? 'preset' : 'default',
      preset: a.backgroundPreset === 'none' ? '' : a.backgroundPreset, customUrl: a.backgroundImageUrl, pendingFile: null, pendingUrl: '',
      x: isNaN(x) ? 50 : x, y: isNaN(y) ? 50 : y, size: a.backgroundSize, overlayEnabled: a.overlayEnabled, overlayOpacity: a.overlayOpacity, blur: a.blur
    });
    this.fileError.set(''); this.saveError.set('');
  }

  private toAppearance(d: Draft): CellgroupAppearance {
    const base = this.store.report()?.cellgroup.appearance || DEFAULT_APPEARANCE;
    return {
      ...base,
      backgroundImageUrl: d.source === 'custom' ? d.pendingUrl || d.customUrl : '',
      backgroundPreset: d.source === 'preset' ? d.preset : d.source === 'none' ? 'none' : '',
      backgroundPosition: `${d.x}% ${d.y}%`, backgroundSize: d.size, overlayEnabled: d.overlayEnabled, overlayOpacity: d.overlayOpacity, blur: d.blur
    };
  }

  private discard(): void {
    const cur = this.d();
    if (cur.pendingUrl) URL.revokeObjectURL(cur.pendingUrl);
    this.store.previewAppearance.set(null);
  }

  patch(p: Partial<Draft>): void { this.d.update((d) => ({ ...d, ...p })); }
  pickPreset(id: string): void { this.clearPending(); this.patch({ source: 'preset', preset: id }); }
  removeBackground(): void { this.clearPending(); this.patch({ source: 'none' }); }
  restoreDefault(): void { this.clearPending(); this.d.update((d) => ({ ...this.blank(), customUrl: d.customUrl })); }
  private clearPending(): void { const u = this.d().pendingUrl; if (u) URL.revokeObjectURL(u); this.patch({ pendingFile: null, pendingUrl: '' }); }

  onFile(e: Event): void { const f = (e.target as HTMLInputElement).files?.[0]; if (f) this.take(f); (e.target as HTMLInputElement).value = ''; }
  onDrop(e: DragEvent): void { e.preventDefault(); this.dragging.set(false); const f = e.dataTransfer?.files?.[0]; if (f) this.take(f); }
  private take(f: File): void {
    this.fileError.set('');
    if (!TYPES.includes(f.type)) { this.fileError.set('Please choose a JPG, PNG or WEBP image.'); return; }
    if (f.size > MAX_BYTES) { this.fileError.set('That image is larger than 5 MB. Please choose a smaller one.'); return; }
    this.clearPending();
    this.patch({ source: 'custom', pendingFile: f, pendingUrl: URL.createObjectURL(f) });
  }

  cancel(): void { this.store.backgroundDrawer.set(false); }

  save(): void {
    const d = this.d(); const id = this.store.cellgroupId();
    const hadCustom = !!this.store.report()?.cellgroup.appearance.backgroundImageUrl;
    this.saving.set(true); this.saveError.set('');

    let step: Observable<unknown>;
    if (d.source === 'custom' && d.pendingFile) step = this.api.uploadImage(id, 'background', d.pendingFile);
    else if (d.source === 'preset') step = this.api.updateAppearance(id, { backgroundPreset: d.preset });
    else if (d.source === 'none') step = this.api.updateAppearance(id, { backgroundPreset: 'none' });
    else if (d.source === 'default') step = hadCustom ? this.api.deleteImage(id, 'background').pipe(concatMap(() => this.api.updateAppearance(id, { backgroundPreset: '' }))) : this.api.updateAppearance(id, { backgroundPreset: '' });
    else step = of(null); // keeping the already-saved custom image

    step.pipe(concatMap(() => this.api.updateAppearance(id, {
      backgroundPosition: `${d.x}% ${d.y}%`, backgroundSize: d.size, overlayEnabled: d.overlayEnabled, overlayOpacity: d.overlayOpacity, blur: d.blur
    }))).subscribe({
      next: () => { this.saving.set(false); this.store.backgroundDrawer.set(false); this.store.reload(); this.store.notify('Background saved.'); },
      error: (e) => { this.saving.set(false); this.saveError.set(e.error?.message || 'Could not save the background. Please try again.'); }
    });
  }
}
