import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

// A small, dependable inline-SVG icon set — avoids depending on an icon
// library whose exact Angular API we can't verify here. Add more `case`
// entries as new icons are needed; every icon shares the same 24x24,
// stroke="currentColor" shape so they drop in anywhere text color is set.
@Component({
  selector: 'app-icon',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg [attr.width]="size" [attr.height]="size" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
         [class]="extraClass">
      <ng-container [ngSwitch]="name">
        <ng-container *ngSwitchCase="'lock'">
          <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </ng-container>
        <ng-container *ngSwitchCase="'user'">
          <circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>
        </ng-container>
        <ng-container *ngSwitchCase="'eye'">
          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z"/><circle cx="12" cy="12" r="3"/>
        </ng-container>
        <ng-container *ngSwitchCase="'eye-off'">
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a13.16 13.16 0 0 1-1.67 2.68"/>
          <path d="M6.61 6.61A13.52 13.52 0 0 0 1 11s4 7 11 7a9.26 9.26 0 0 0 5.39-1.61"/>
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/>
        </ng-container>
        <ng-container *ngSwitchCase="'chevron-down'"><path d="M6 9l6 6 6-6"/></ng-container>
        <ng-container *ngSwitchCase="'landmark'">
          <path d="M3 22h18"/><path d="M4 10h16"/><path d="M4 22V10"/><path d="M20 22V10"/><path d="M12 2 2 8h20L12 2Z"/>
        </ng-container>
        <ng-container *ngSwitchCase="'bell'">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </ng-container>
        <ng-container *ngSwitchCase="'menu'"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></ng-container>
        <ng-container *ngSwitchCase="'users'">
          <circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M17 11a4 4 0 1 0 0-8"/><path d="M22 21c0-3-2-5.5-5-6.5"/>
        </ng-container>
        <ng-container *ngSwitchCase="'user-plus'">
          <circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M19 8v6"/><path d="M16 11h6"/>
        </ng-container>
        <ng-container *ngSwitchCase="'users-round'">
          <circle cx="9" cy="7" r="4"/><circle cx="17" cy="9" r="3"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M15 15c2.5.5 4 2 4 6"/>
        </ng-container>
        <ng-container *ngSwitchCase="'clipboard-check'">
          <rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 3h6v3H9z"/><path d="M9 13l2 2 4-4"/>
        </ng-container>
        <ng-container *ngSwitchCase="'clipboard-list'">
          <rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 3h6v3H9z"/><path d="M9 12h6"/><path d="M9 16h6"/>
        </ng-container>
        <ng-container *ngSwitchCase="'bar-chart-3'"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></ng-container>
        <ng-container *ngSwitchCase="'heart-handshake'">
          <path d="M12 6c-1.5-2-4-3-6-1.5S3 9 5 11l7 7 7-7c2-2 2.5-4.5.5-6.5S16 2 14 4l-1 1-1-1Z"/>
        </ng-container>
        <ng-container *ngSwitchCase="'search'"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></ng-container>
        <ng-container *ngSwitchCase="'user-check'"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M16 11l2 2 4-4"/></ng-container>
        <ng-container *ngSwitchCase="'user-x'"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M17 8l5 5"/><path d="M22 8l-5 5"/></ng-container>
        <ng-container *ngSwitchCase="'shield-check'"><path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-4Z"/><path d="M9 12l2 2 4-4"/></ng-container>
        <ng-container *ngSwitchCase="'droplet'"><path d="M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13Z"/></ng-container>
        <ng-container *ngSwitchCase="'calculator'"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8"/><path d="M8 11h.01"/><path d="M12 11h.01"/><path d="M16 11h.01"/><path d="M8 15h.01"/><path d="M12 15h.01"/><path d="M16 15h.01"/><path d="M8 19h.01"/><path d="M12 19h.01"/><path d="M16 19h.01"/></ng-container>
        <ng-container *ngSwitchCase="'settings'"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.14.42.5.75 1 .91.17.06.34.09.51.09H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></ng-container>
        <ng-container *ngSwitchCase="'pencil'"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></ng-container>
        <ng-container *ngSwitchCase="'trash-2'"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></ng-container>
        <ng-container *ngSwitchCase="'layout-dashboard'"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></ng-container>
        <ng-container *ngSwitchCase="'scan-line'"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M3 12h18"/></ng-container>
        <ng-container *ngSwitchCase="'calendar'"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></ng-container>
        <ng-container *ngSwitchCase="'calendar-plus'"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="M12 14v5"/><path d="M9.5 16.5h5"/></ng-container>
        <ng-container *ngSwitchCase="'coins'"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/></ng-container>
        <ng-container *ngSwitchCase="'file-text'"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></ng-container>
        <ng-container *ngSwitchCase="'image'"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></ng-container>
        <ng-container *ngSwitchCase="'copy'"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></ng-container>
        <ng-container *ngSwitchCase="'book-open'"><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/></ng-container>
        <ng-container *ngSwitchCase="'plus'"><path d="M12 5v14"/><path d="M5 12h14"/></ng-container>
        <ng-container *ngSwitchCase="'download'"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></ng-container>
        <ng-container *ngSwitchCase="'upload'"><path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 21h14"/></ng-container>
        <ng-container *ngSwitchCase="'x'"><path d="M18 6 6 18"/><path d="M6 6l12 12"/></ng-container>
        <ng-container *ngSwitchCase="'check'"><path d="M20 6 9 17l-5-5"/></ng-container>
        <ng-container *ngSwitchCase="'map-pin'"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></ng-container>
        <ng-container *ngSwitchCase="'chevron-right'"><path d="m9 6 6 6-6 6"/></ng-container>
        <ng-container *ngSwitchCase="'chevron-left'"><path d="m15 6-6 6 6 6"/></ng-container>
        <ng-container *ngSwitchCase="'chevron-up'"><path d="m6 15 6-6 6 6"/></ng-container>
        <ng-container *ngSwitchCase="'arrow-left'"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></ng-container>
        <ng-container *ngSwitchCase="'zap'"><path d="M13 2 3 14h9l-1 8 10-12h-9Z"/></ng-container>
        <ng-container *ngSwitchCase="'clock'"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></ng-container>
        <ng-container *ngSwitchCase="'printer'"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></ng-container>
        <ng-container *ngSwitchCase="'external-link'"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></ng-container>
        <ng-container *ngSwitchCase="'layout-grid'"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></ng-container>
        <ng-container *ngSwitchCase="'list'"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></ng-container>
        <ng-container *ngSwitchCase="'more-horizontal'"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></ng-container>
        <ng-container *ngSwitchCase="'mountain'"><path d="m8 3 4 8 5-5 5 15H2Z"/></ng-container>
        <ng-container *ngSwitchCase="'refresh'"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></ng-container>
        <ng-container *ngSwitchCase="'archive'"><rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></ng-container>
        <ng-container *ngSwitchCase="'filter'"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5Z"/></ng-container>
        <ng-container *ngSwitchCase="'phone'"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8.1 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></ng-container>
        <ng-container *ngSwitchCase="'mail'"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></ng-container>
        <ng-container *ngSwitchCase="'sliders'"><path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/></ng-container>
        <ng-container *ngSwitchCase="'log-out'"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></ng-container>
        <ng-container *ngSwitchCase="'arrow-right'"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></ng-container>
        <ng-container *ngSwitchCase="'palette'"><circle cx="13.5" cy="6.5" r=".6"/><circle cx="17.5" cy="10.5" r=".6"/><circle cx="8.5" cy="7.5" r=".6"/><circle cx="6.5" cy="12.5" r=".6"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4a4.6 4.6 0 0 0 4.6-4.6C22 6 17.5 2 12 2Z"/></ng-container>
        <ng-container *ngSwitchCase="'info'"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></ng-container>
        <ng-container *ngSwitchCase="'trending-up'"><path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/></ng-container>
        <ng-container *ngSwitchCase="'undo'"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/></ng-container>
        <ng-container *ngSwitchDefault><circle cx="12" cy="12" r="9"/></ng-container>
      </ng-container>
    </svg>
  `
})
export class IconComponent {
  @Input() name = '';
  @Input() size = 18;
  @Input() extraClass = '';
}
