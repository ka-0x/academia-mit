import type { APIRoute } from 'astro';
import { getCalendarSources } from '../lib/calendar';
import { getClasses } from '../lib/classes';
import { academicEventsFromSources } from '../lib/activities';

/**
 * Build-time list of academic calendar events for the global activity panel.
 * Extracurricular events live in the browser (localStorage) and are merged
 * client-side with this list. Built from the same .ics sources as the
 * Campus calendar, so there is one source of truth.
 */
export const GET: APIRoute = async () => {
  const now = Date.now();
  const from = now - 180 * 86400000;
  const to = now + 900 * 86400000;
  const classes = await getClasses();
  const courseSlugsByCode = Object.fromEntries(classes.map((klass) => [klass.code, klass.slug]));
  const events = academicEventsFromSources(getCalendarSources(), from, to, courseSlugsByCode);
  return new Response(JSON.stringify({ generatedAt: new Date(now).toISOString(), events }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
