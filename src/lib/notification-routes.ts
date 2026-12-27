/** Route resolution for every notification kind. Pure so it can be tested. */

export type RoutableNotificationKind = 'class' | 'due' | 'exam' | 'deadline' | 'study' | 'quant' | 'security' | 'review';

export interface NotificationRouteContext {
  courseSlug?: string | null;
  researchId?: string | null;
}

export function notificationUrlFor(kind: RoutableNotificationKind, ctx: NotificationRouteContext): string {
  if (kind === 'quant' || kind === 'security' || kind === 'review') {
    return ctx.researchId ? `/research/programme/${ctx.researchId}` : '/research#research-programme';
  }
  if (kind === 'class' || kind === 'due' || kind === 'exam' || kind === 'study') {
    return ctx.courseSlug ? `/classes/${ctx.courseSlug}#academic-workspace` : '/curriculum#calendar';
  }
  return '/curriculum#calendar';
}
