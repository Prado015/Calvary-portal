import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ResolvedTheme } from '../../../core/utils/department-theme';

// The background layers behind a portal, a dashboard or a sidebar. Content stays readable because a shade in the
// department's own background colour sits over any image, at the opacity the administrator chose.
// If the image cannot be loaded the clean default theme is drawn instead.
@Component({
  selector: 'app-portal-background',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="portal-bg-layer" [style.position]="fixed ? 'fixed' : 'absolute'" aria-hidden="true">
      <div class="portal-bg-img"
           [style.background]="showImage ? null : css"
           [style.background-image]="showImage ? 'url(&quot;' + theme!.background.imageUrl + '&quot;)' : null"
           [style.background-size]="theme?.background?.size" [style.background-position]="theme?.background?.position"
           [style.filter]="showImage && theme!.background.blur ? 'blur(' + theme!.background.blur + 'px)' : null"
           [style.transform]="showImage && theme!.background.blur ? 'scale(1.06)' : null"></div>
      <div class="portal-bg-shade" [style.opacity]="showImage ? theme!.background.overlay / 100 : 0"></div>
      <!-- probe: lets us notice a broken or missing image and fall back -->
      <img *ngIf="theme?.background?.imageUrl" [src]="theme!.background.imageUrl" alt="" hidden loading="lazy" (error)="failed = true" (load)="failed = false" />
    </div>
  `
})
export class PortalBackgroundComponent {
  @Input() theme: ResolvedTheme | null = null;
  /** true = covers the whole viewport (portal scope); false = fills its positioned parent. */
  @Input() fixed = false;
  failed = false;

  get showImage(): boolean { return !!this.theme && this.theme.background.type === 'image' && !!this.theme.background.imageUrl && !this.failed; }
  get css(): string {
    const b = this.theme?.background;
    if (!b) return '';
    return (b.type === 'image' ? b.fallback : b.css) || b.fallback;
  }
}
