import { Injectable, computed, inject } from '@angular/core';
import { DepartmentStore } from './department-store.service';
import { ResolvedTheme, resolveTheme } from '../utils/department-theme';

/**
 * The active portal's look. Provided by PortalLayout (next to DepartmentStore), so each open portal has its own theme and
 * leaving it removes it: the CSS variables are bound to the portal's root element only, never to <body> or another portal.
 */
@Injectable()
export class DepartmentThemeService {
  private store = inject(DepartmentStore);

  readonly theme = computed<ResolvedTheme | null>(() => {
    const d = this.store.department();
    return d ? resolveTheme(d) : null;
  });
  /** Bound to [ngStyle] on the portal root. */
  readonly vars = computed(() => this.theme()?.vars ?? {});
}
