export type RoutableNotificationKind = 'class' | 'due' | 'exam' | 'deadline' | 'study' | 'quant' | 'security' | 'review' | 'project';

/** Whether a summary is a generated study-plan block ("Course — Activity"). */
export function isStudySummary(summary: string): boolean {
  return String(summary || '').includes(' — ');
}

/** Classify a notification/calendar item into a routable kind. */
export function notificationKindFor(
  summary: string,
  course: string | null,
  isRegistrar: boolean,
  projectSlug: string | null = null,
): RoutableNotificationKind {
  if (projectSlug) return 'project';
  const s = String(summary || '').trim();
  if (/^Quant Research\b/.test(s)) return 'quant';
  if (/^Security Research\b/.test(s)) return 'security';
  if (/^Weekly Research Review\b/.test(s)) return 'review';
  if (isStudySummary(s)) return 'study';
  if (isRegistrar || !course) return 'deadline';
  if (/\bdue\b/i.test(s)) return 'due';
  if (/\b(exam|midterm|quiz|final)\b/i.test(s)) return 'exam';
  const rest = s.slice(String(course).length).trim();
  if (/\b(lec|rec|lab|tutorial|lecture|recitation)\b/i.test(rest)) return 'class';
  return 'deadline';
}

export interface NotificationRouteContext {
  courseSlug?: string | null;
  researchId?: string | null;
  projectSlug?: string | null;
}

export function notificationUrlFor(kind: RoutableNotificationKind, ctx: NotificationRouteContext): string {
  if (kind === 'project') {
    return ctx.projectSlug ? `/projects/${ctx.projectSlug}` : '/projects';
  }
  if (kind === 'quant' || kind === 'security' || kind === 'review') {
    return ctx.researchId ? `/research/programme/${ctx.researchId}` : '/research#research-programme';
  }
  if (kind === 'class' || kind === 'due' || kind === 'exam' || kind === 'study') {
    return ctx.courseSlug ? `/classes/${ctx.courseSlug}#academic-workspace` : '/curriculum#calendar';
  }
  return '/curriculum#calendar';
}
