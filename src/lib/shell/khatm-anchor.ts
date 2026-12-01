/**
 * Khatm anchor glue (SPEC Section 10.1): when the plan carries a newTab
 * anchor, every new tab draws and commits the next unread range and surfaces
 * it as a toast. Installed once at startup.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { assignmentForAnchor, commitAssignment, khatm } from '../apps/khatm/khatm-store';
import { pushToast } from '../ui/toasts';
import { t } from '../i18n';
import { setNewTabAnchorHook } from '../core/tabs-store';

export function installKhatmAnchors(): void {
  setNewTabAnchorHook(() => {
    const anchor = khatm.value.plan.anchors.find((a) => a.kind === 'newTab');
    if (!anchor) return;
    const assignment = assignmentForAnchor('newTab', anchor.pages);
    if (!assignment) return;
    commitAssignment(assignment);
    pushToast(t('khatm.nextAssignment'), assignment.fromPage + ' - ' + assignment.toPage, 6000);
  });
}
