export type RoutableNotificationKind =
  'class' | 'due' | 'exam' | 'deadline' | 'study' | 'quant' | 'security' | 'review' | 'project' | 'cybersecurity';

/** Build a readable title for an OST2 notification from its calendar summary. */
export function notificationTitleFor(summary: string): string | null {
  const s = String(summary || '').trim();
  if (!/^OST2\b/i.test(s)) return null;
  const courseMatch = /Course material:\s*(.+)$/i.exec(s);
  if (courseMatch) {
    const topic = courseMatch[1].trim();
    return topic ? `OST2 — Secure Development 1001: ${topic}` : 'OST2 — Secure Development 1001';
  }
  const practiceMatch = /Practical exercises?:\s*(.+)$/i.exec(s);
  if (practiceMatch) {
    const topic = practiceMatch[1].trim();
    return topic ? `OST2 — Practical Exercise: ${topic}` : 'OST2 — Practical Exercise';
  }
  return s;
}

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
  if (/^OST2\b/i.test(s)) return 'cybersecurity';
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

export function notificationUrlFor(kind: RoutableNotificationKind, ctx: NotificationRouteContext | null | undefined): string {
  const safeCtx = ctx ?? {};
  if (kind === 'project') {
    return safeCtx.projectSlug ? `/projects/${safeCtx.projectSlug}` : '/projects';
  }
  if (kind === 'quant' || kind === 'security' || kind === 'review') {
    return safeCtx.researchId ? `/research/programme/${safeCtx.researchId}` : '/research#research-programme';
  }
  if (kind === 'cybersecurity') {
    return '/pathways/ost2';
  }
  if (kind === 'class' || kind === 'due' || kind === 'exam' || kind === 'study') {
    return safeCtx.courseSlug ? `/classes/${safeCtx.courseSlug}#academic-workspace` : '/curriculum#calendar';
  }
  return '/curriculum#calendar';
}
