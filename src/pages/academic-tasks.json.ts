import type { APIRoute } from 'astro';
import { getAcademicData } from '../lib/academic-data';

/** Build-time academic tasks, derived from class schedules and the research programme. */
export const GET: APIRoute = async () => {
  const data = await getAcademicData();
  return new Response(JSON.stringify({ generatedAt: data.generatedAt, term: data.term, tasks: data.tasks }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
