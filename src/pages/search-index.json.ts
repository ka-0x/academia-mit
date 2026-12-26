import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { buildViewData, getTracks, LEVEL_NAMES } from '../lib/curriculum';
import { getRoadmaps, getRoadmapSubjects, entrySummary, roadmapStats } from '../lib/roadmaps';
import { getClasses } from '../lib/classes';
import { formatDate } from '../lib/format';

interface SearchItem {
  title: string;
  description: string;
  url: string;
  type: 'page' | 'subject' | 'post' | 'paper' | 'project' | 'event';
  meta: string;
  badge: string;
}

function trim(value: string, max = 150): string {
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export const GET: APIRoute = async () => {
  const items: SearchItem[] = [];

  const pages: { title: string; url: string; description: string; badge: string }[] = [
    { title: 'Home', url: '/', description: 'Francis Nyoro: public learning log, portfolio and build-in-public journal.', badge: 'HM' },
    { title: 'Campus', url: '/curriculum', description: 'My current semester, class history, schedule, academic calendar and study activities.', badge: 'CP' },
    { title: '3D roadmap graph', url: '/roadmap#mindmap', description: 'Interactive 3D mindmap of every subject in the Course 6 and Course 18 roadmaps: hover for prerequisites and unlocks.', badge: '3D' },
    { title: 'This semester timetable', url: '/curriculum#schedule', description: 'This term on my custom academic calendar: subjects, school and units, editable in the browser.', badge: 'SC' },
    { title: 'Academic calendar', url: '/curriculum#calendar', description: 'Month calendar fed by .ics files: MIT Registrar academic calendar, Hydrant and Google Calendar imports.', badge: 'CD' },
    { title: 'Career roadmap', url: '/roadmap', description: 'Course 6 EECS and Course 18 mathematics roadmaps in order, with current MIT subject data for every subject.', badge: 'RM' },
    { title: 'Journey', url: '/journey', description: 'Career timeline: learning, research, Khaos Group and events.', badge: 'JR' },
    { title: 'This semester', url: '/semester', description: 'Current subjects, weekly plan, hours logged and goals.', badge: 'SM' },
    { title: 'Lectures', url: '/lectures', description: 'Completed lectures and courses with notes and links.', badge: 'LC' },
    { title: 'Research', url: '/research', description: 'Papers, preprints and technical reports.', badge: 'RS' },
    { title: 'Projects', url: '/projects', description: 'Project showcase and case studies across quant, security, hardware, systems and math.', badge: 'PR' },
    { title: 'Events', url: '/events', description: 'Hackathons, online CTFs and conferences with results and write-ups.', badge: 'EV' },
    { title: 'Blog & vlog', url: '/blog', description: 'Posts and videos from the work, in public.', badge: 'BL' },
    { title: 'Khaos Group', url: '/khaos', description: 'Founder & CEO Francis Nyoro. Public-safe overview: architecture, phases and principles.', badge: 'KG' },
    { title: 'Contact', url: '/contact', description: 'How to reach me and my profiles on HackerOne, CTFs, LeetCode, GitHub and other sites.', badge: 'CT' },
    { title: 'About', url: '/about', description: 'Story, motivation, principles, notices and credits.', badge: 'AB' },
    { title: 'Now', url: '/now', description: 'What I am doing this month.', badge: 'NW' },
    { title: 'Style guide', url: '/style-guide', description: 'Design tokens, type, colour, components and motion.', badge: 'SG' },
  ];
  for (const page of pages) {
    items.push({ title: page.title, description: page.description, url: page.url, type: 'page', meta: 'Page', badge: page.badge });
  }

  const tracks = await getTracks();
  const allView = buildViewData(tracks, 'all');
  for (const course of allView.courses) {
    if (course.kind === 'area') continue;
    items.push({
      title: `${course.code} — ${course.title}`,
      description: trim(course.why || course.topics.slice(0, 4).join(', ') || 'Knowledge area'),
      url: `/curriculum/${course.tracks[0] ?? '6-3'}/${course.id}`,
      type: 'subject',
      meta: `Subject · Course ${course.tracks.join(', ')} · Stage ${course.stageId} · ${course.level} ${LEVEL_NAMES[course.level]}`,
      badge: course.level,
    });
  }

  const classes = await getClasses();
  for (const cls of classes) {
    items.push({
      title: `${cls.code} — ${cls.title} (class)`,
      description: trim(cls.description),
      url: `/classes/${cls.slug}`,
      type: 'page',
      meta: `Class · ${cls.term} · ${cls.school}`,
      badge: 'CL',
    });
  }

  const roadmapSubjects = getRoadmapSubjects();
  for (const subject of roadmapSubjects.values()) {
    const roadmap = getRoadmaps().find((item) => item.id === subject.roadmapId);
    items.push({
      title: `${subject.code} — ${subject.title}`,
      description: trim(entrySummary(subject.primary.entry)),
      url: `/roadmap/${subject.slug}`,
      type: 'subject',
      meta: `Roadmap subject · ${subject.roadmapLabel}${roadmap ? ` (${roadmapStats(roadmap).subjects} subjects)` : ''} · Stage ${subject.primary.stageId}${subject.level ? ` · ${subject.level} ${LEVEL_NAMES[subject.level]}` : ''}`,
      badge: subject.level ?? 'RM',
    });
  }

  const [posts, papers, projects, events] = await Promise.all([
    getCollection('blog'),
    getCollection('research'),
    getCollection('projects'),
    getCollection('events'),
  ]);

  for (const post of posts.filter((item) => !item.data.draft)) {
    items.push({
      title: post.data.title,
      description: trim(post.data.description),
      url: `/blog/${post.id}`,
      type: 'post',
      meta: `${post.data.format === 'vlog' ? 'Vlog' : 'Blog'} · ${formatDate(post.data.date)}`,
      badge: 'BL',
    });
  }

  for (const paper of papers) {
    items.push({
      title: paper.data.title,
      description: trim(paper.data.abstract),
      url: `/research/${paper.id}`,
      type: 'paper',
      meta: `Research · ${paper.data.status} · ${formatDate(paper.data.date)}`,
      badge: 'RS',
    });
  }

  for (const project of projects) {
    items.push({
      title: project.data.title,
      description: trim(project.data.summary),
      url: `/projects/${project.id}`,
      type: 'project',
      meta: `Project · ${project.data.tags.slice(0, 4).join(', ')}`,
      badge: 'PR',
    });
  }

  for (const event of events) {
    const excerpt = (event.body ?? '')
      .split('\n')
      .filter((line) => line.trim() && !line.trim().startsWith('>') && !line.trim().startsWith('#'))
      .slice(0, 1)
      .join(' ');
    items.push({
      title: event.data.title,
      description: trim(event.data.result ? `${event.data.result}. ${excerpt}` : excerpt || 'Event write-up.'),
      url: `/events/${event.id}`,
      type: 'event',
      meta: `Event · ${event.data.category} · ${formatDate(event.data.date, 'Date to add')}`,
      badge: 'EV',
    });
  }

  return new Response(JSON.stringify({ items }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
