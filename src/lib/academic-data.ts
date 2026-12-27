import { getCalendarSources } from './calendar';
import { getClasses } from './classes';
import { getSemester } from './site';
import { researchFromSources, type ResearchRecord } from './research';
import { tasksFromClasses, tasksFromResearch, type AcademicTask } from './tasks';

export interface AcademicData {
  generatedAt: string;
  term: string;
  research: ResearchRecord[];
  tasks: AcademicTask[];
}

let cached: AcademicData | null = null;

/** Build-time academic records shared by the Research page, tasks endpoint, notifications and dashboard. */
export async function getAcademicData(): Promise<AcademicData> {
  if (cached) return cached;
  const now = Date.now();
  const from = Date.parse('2026-11-01T00:00:00Z');
  const to = Date.parse('2027-07-01T00:00:00Z');
  const sources = getCalendarSources();
  const research = researchFromSources(sources, { expandFrom: from, expandTo: to });
  const classes = await getClasses();
  const currentTerm = (getSemester().term ?? '').toLowerCase();
  const currentClasses = currentTerm ? classes.filter((c) => !c.term || c.term.toLowerCase().includes(currentTerm)) : classes;
  const tasks = [...tasksFromClasses(currentClasses), ...tasksFromResearch(research)].sort(
    (a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title),
  );
  cached = {
    generatedAt: new Date(now).toISOString(),
    term: getSemester().term ?? 'Early Spring 2027',
    research,
    tasks,
  };
  return cached;
}
