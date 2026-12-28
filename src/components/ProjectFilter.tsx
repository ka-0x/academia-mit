import { useEffect, useMemo, useState } from 'react';

export interface ProjectCardData {
  slug: string;
  title: string;
  summary: string;
  tags: string[];
  status: string;
  date: string;
  tech: string[];
  sample: boolean;
  cover: string | null;
  repo: string | null;
  demo: string | null;
  level: string | null;
  category: string | null;
  eecsSubjects: string[];
  mathSubjects: string[];
  duration: string | null;
  scheduledPeriod: string | null;
  deliverables: string[];
  realWorldRelevance: string | null;
  priority?: string;
  academicPeriod?: string;
  discipline?: string;
  researchQuestion?: string;
  prerequisites: string[];
  relatedProjects: string[];
  resourceCount: number;
  progress: number;
}

interface Props {
  projects: ProjectCardData[];
  base: string;
}

export default function ProjectFilter({ projects, base }: Props) {
  const [activeTag, setActiveTag] = useState('all');
  const [activeLevel, setActiveLevel] = useState('all');
  const [activeCategory, setActiveCategory] = useState('all');
  const [activePriority, setActivePriority] = useState('all');
  const [activePeriod, setActivePeriod] = useState('all');
  const [activeStatus, setActiveStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [ready, setReady] = useState(false);

  const tags = useMemo(() => {
    const set = new Set<string>();
    for (const project of projects) for (const tag of project.tags) set.add(tag);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const levels = useMemo(() => Array.from(new Set(projects.map((p) => p.level).filter((v): v is string => Boolean(v)))).sort(), [projects]);
  const categories = useMemo(() => Array.from(new Set(projects.map((p) => p.category).filter((v): v is string => Boolean(v)))).sort(), [projects]);
  const priorities = useMemo(() => Array.from(new Set(projects.map((p) => p.priority).filter((v): v is string => Boolean(v)))).sort(), [projects]);
  const periods = useMemo(() => Array.from(new Set(projects.map((p) => p.academicPeriod).filter((v): v is string => Boolean(v)))).sort(), [projects]);
  const statuses = useMemo(() => Array.from(new Set(projects.map((p) => p.status).filter((v): v is string => Boolean(v)))).sort(), [projects]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tag = params.get('tag');
    if (tag && tags.includes(tag)) setActiveTag(tag);
    setQuery(params.get('q') ?? '');
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams();
    if (activeTag !== 'all') params.set('tag', activeTag);
    if (query.trim()) params.set('q', query.trim());
    const qs = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  }, [ready, activeTag, query]);

  const filtered = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return projects.filter((project) => {
      if (activeTag !== 'all' && !project.tags.includes(activeTag)) return false;
      if (activeLevel !== 'all' && project.level !== activeLevel) return false;
      if (activeCategory !== 'all' && project.category !== activeCategory) return false;
      if (activePriority !== 'all' && project.priority !== activePriority) return false;
      if (activePeriod !== 'all' && project.academicPeriod !== activePeriod) return false;
      if (activeStatus !== 'all' && project.status !== activeStatus) return false;
      if (terms.length === 0) return true;
      const haystack = `${project.title} ${project.summary} ${project.tags.join(' ')} ${project.tech.join(' ')} ${project.status} ${project.level ?? ''} ${project.category ?? ''} ${project.priority ?? ''} ${project.academicPeriod ?? ''} ${project.discipline ?? ''} ${project.researchQuestion ?? ''} ${project.prerequisites.join(' ')} ${project.relatedProjects.join(' ')}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [projects, activeTag, query]);

  return (
    <div>
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="chip-row" role="group" aria-label="Filter projects by tag">
          <button className="chip" type="button" aria-pressed={activeTag === 'all'} onClick={() => setActiveTag('all')}>
            All <span className="faint">{projects.length}</span>
          </button>
          {tags.map((tag) => (
            <button className="chip" type="button" key={tag} aria-pressed={activeTag === tag} onClick={() => setActiveTag(tag)}>
              {tag} <span className="faint">{projects.filter((project) => project.tags.includes(tag)).length}</span>
            </button>
          ))}
        </div>
        <div className="search-field" style={{ maxWidth: '300px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <label className="sr-only" htmlFor="project-search">
            Search projects
          </label>
          <input
            id="project-search"
            className="input"
            type="search"
            placeholder="Search projects…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
        </div>
      </div>

      <div className="chip-row" style={{ marginTop: '0.8rem', flexWrap: 'wrap' }} role="group" aria-label="Filter projects by academic metadata">
        <select className="input" value={activeLevel} onChange={(e) => setActiveLevel(e.target.value)} aria-label="Filter by level">
          <option value="all">All levels</option>
          {levels.map((v) => <option value={v} key={v}>{v}</option>)}
        </select>
        <select className="input" value={activeCategory} onChange={(e) => setActiveCategory(e.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {categories.map((v) => <option value={v} key={v}>{v}</option>)}
        </select>
        <select className="input" value={activePriority} onChange={(e) => setActivePriority(e.target.value)} aria-label="Filter by priority">
          <option value="all">All priorities</option>
          {priorities.map((v) => <option value={v} key={v}>{v}</option>)}
        </select>
        <select className="input" value={activePeriod} onChange={(e) => setActivePeriod(e.target.value)} aria-label="Filter by academic period">
          <option value="all">All periods</option>
          {periods.map((v) => <option value={v} key={v}>{v}</option>)}
        </select>
        <select className="input" value={activeStatus} onChange={(e) => setActiveStatus(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {statuses.map((v) => <option value={v} key={v}>{v}</option>)}
        </select>
      </div>

      <p className="tiny faint" style={{ marginTop: '0.9rem' }} aria-live="polite">
        Showing {filtered.length} of {projects.length} project{projects.length === 1 ? '' : 's'}
        {activeTag !== 'all' ? ` tagged “${activeTag}”` : ''}.
      </p>

      {filtered.length === 0 ? (
        <div className="empty-state" style={{ marginTop: '1rem' }}>
          <p className="empty-state-title">No projects match these filters</p>
          <p>Try another tag or a shorter search term.</p>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setActiveTag('all');
              setActiveLevel('all');
              setActiveCategory('all');
              setActivePriority('all');
              setActivePeriod('all');
              setActiveStatus('all');
              setQuery('');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="project-grid">
          {filtered.map((project) => (
            <a className="card" href={`${base}/projects/${project.slug}`} key={project.slug}>
              {project.cover && (
                <img
                  src={/^https?:\/\//i.test(project.cover) ? project.cover : `${base}${project.cover}`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 'var(--radius-md)', border: '1px solid var(--line)' }}
                />
              )}
              <div className="card-kicker">
                <span>{project.status}</span>
                <span>{project.date}</span>
              </div>
              <h2 className="card-title">{project.title}</h2>
              {project.level && (
                <p className="tiny faint" style={{ margin: '0.25rem 0 0.5rem', fontWeight: 600 }}>
                  {project.level}{project.category ? ` · ${project.category}` : ''}
                </p>
              )}
              <p className="card-text">{project.summary}</p>
              {project.realWorldRelevance && (
                <p className="card-text" style={{ fontSize: '0.85rem', marginTop: '0.4rem' }}>
                  <strong>Relevance:</strong> {project.realWorldRelevance}
                </p>
              )}
              {(project.eecsSubjects.length > 0 || project.mathSubjects.length > 0) && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}>
                  {project.eecsSubjects.length > 0 && (
                    <p style={{ margin: '0.15rem 0' }}><strong>EECS:</strong> {project.eecsSubjects.join(', ')}</p>
                  )}
                  {project.mathSubjects.length > 0 && (
                    <p style={{ margin: '0.15rem 0' }}><strong>Math:</strong> {project.mathSubjects.join(', ')}</p>
                  )}
                </div>
              )}
              {(project.duration || project.scheduledPeriod) && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}>
                  {project.duration && <p style={{ margin: '0.15rem 0' }}><strong>Duration:</strong> {project.duration}</p>}
                  {project.scheduledPeriod && <p style={{ margin: '0.15rem 0' }}><strong>Scheduled:</strong> {project.scheduledPeriod}</p>}
                </div>
              )}
              {(project.priority || project.academicPeriod) && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}>
                  {project.priority && <p style={{ margin: '0.15rem 0' }}><strong>Priority:</strong> {project.priority}</p>}
                  {project.academicPeriod && <p style={{ margin: '0.15rem 0' }}><strong>Period:</strong> {project.academicPeriod}</p>}
                  {project.resourceCount > 0 && <p style={{ margin: '0.15rem 0' }}><strong>Resources:</strong> {project.resourceCount}</p>}
                </div>
              )}
              {project.deliverables.length > 0 && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}>
                  <strong>Deliverables:</strong>
                  <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem' }}>
                    {project.deliverables.slice(0, 4).map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                    {project.deliverables.length > 4 && <li>…and {project.deliverables.length - 4} more</li>}
                  </ul>
                </div>
              )}
              <div style={{ marginTop: '0.6rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                  <span>Progress</span>
                  <span>{project.progress}%</span>
                </div>
                <div style={{ height: '6px', background: 'var(--line, #ddd)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ width: `${project.progress}%`, height: '100%', background: 'var(--accent, #b8860b)' }} />
                </div>
              </div>
              <div className="tag-list">
                {project.tags.map((tag) => (
                  <span className="tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
              <div className="card-footer">
                <span>
                  {project.sample ? 'Sample · delete me' : project.tech.join(' · ') || 'Project'}
                </span>
                <span aria-hidden="true">Case study →</span>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
