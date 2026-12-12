import { CanDeactivateFn } from '@angular/router';

export interface HasUnsavedChanges { canLeave(): boolean; }

/** Asks before leaving a page that still has unsaved edits (used by Appearance & Branding). */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => (component.canLeave ? component.canLeave() : true);
