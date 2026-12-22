import { useEffect, useState } from 'react';

export interface TimetableSubject {
  code: string;
  title: string;
  school: string;
  units: number | null;
  note: string;
}

interface Props {
  initialTerm: string;
  initialSubjects: TimetableSubject[];
  /** Lower-case subject code -> roadmap URL, where a matching page exists. */
  links: Record<string, string>;
}

const STORAGE_KEY = 'fn-timetable-v1';

function normalise(value: unknown): { term: string; subjects: TimetableSubject[] } | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as { term?: unknown; subjects?: unknown };
  if (typeof record.term !== 'string' || !Array.isArray(record.subjects)) return null;
  const subjects: TimetableSubject[] = [];
  for (const item of record.subjects) {
    if (!item || typeof item !== 'object') continue;
    const source = item as Record<string, unknown>;
    subjects.push({
      code: typeof source.code === 'string' ? source.code : '',
      title: typeof source.title === 'string' ? source.title : '',
      school: typeof source.school === 'string' ? source.school : '',
      units: typeof source.units === 'number' && Number.isFinite(source.units) ? source.units : null,
      note: typeof source.note === 'string' ? source.note : '',
    });
  }
  return { term: record.term, subjects };
}

function totalUnits(subjects: TimetableSubject[]): number {
  return subjects.reduce((sum, subject) => sum + (subject.units ?? 0), 0);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function quote(value: string): string {
  return JSON.stringify(value);
}

/** The `content/semester.yaml` snippet that matches the timetable. */
export function toSemesterYaml(term: string, subjects: TimetableSubject[]): string {
  const lines = [`term: ${quote(term)}`];
  if (subjects.length === 0) {
    lines.push('subjects: []');
    return `${lines.join('\n')}\n`;
  }
  lines.push('subjects:');
  for (const subject of subjects) {
    lines.push(`  - code: ${quote(subject.code)}`);
    lines.push(`    title: ${quote(subject.title)}`);
    if (subject.school) lines.push(`    school: ${quote(subject.school)}`);
    lines.push(`    units: ${subject.units === null ? 'null' : subject.units}`);
    if (subject.note) lines.push(`    note: ${quote(subject.note)}`);
  }
  return `${lines.join('\n')}\n`;
}

export default function SemesterTimetable({ initialTerm, initialSubjects, links }: Props) {
  const [term, setTerm] = useState(initialTerm);
  const [subjects, setSubjects] = useState<TimetableSubject[]>(initialSubjects);
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState(false);
  const [status, setStatus] = useState('');
  const [showYaml, setShowYaml] = useState(false);

  // Local edits live in this browser only; content/semester.yaml stays the source of truth.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = normalise(JSON.parse(raw));
      if (!saved) return;
      setTerm(saved.term);
      setSubjects(saved.subjects);
      setLocal(true);
    } catch {
      // Unreadable local edits are ignored; the site version stays.
    }
  }, []);

  const save = (nextTerm: string, nextSubjects: TimetableSubject[]) => {
    setTerm(nextTerm);
    setSubjects(nextSubjects);
    setLocal(true);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ term: nextTerm, subjects: nextSubjects }));
    } catch {
      setStatus('Could not save in this browser. Copy the YAML to keep these edits.');
    }
  };

  const patchSubject = (index: number, patch: Partial<TimetableSubject>) => {
    save(
      term,
      subjects.map((subject, i) => (i === index ? { ...subject, ...patch } : subject)),
    );
  };

  const addSubject = () => {
    save(term, [...subjects, { code: '', title: '', school: 'MIT', units: null, note: '' }]);
  };

  const removeSubject = (index: number) => {
    save(
      term,
      subjects.filter((_, i) => i !== index),
    );
  };

  const reset = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clear.
    }
    setTerm(initialTerm);
    setSubjects(initialSubjects);
    setLocal(false);
    setStatus('Timetable reset to the site version.');
  };

  const copyYaml = async () => {
    setShowYaml(true);
    try {
      await navigator.clipboard.writeText(toSemesterYaml(term, subjects));
      setStatus('Copied the YAML. Paste it into content/semester.yaml.');
    } catch {
      setStatus('Copy failed. Select the YAML below and copy it by hand.');
    }
  };

  const total = totalUnits(subjects);
  const yaml = toSemesterYaml(term, subjects);

  return (
    <div className="tt" data-editing={editing ? 'true' : undefined}>
      <div className="tt-head">
        <div>
          <p className="eyebrow eyebrow-plain tt-eyebrow">{local ? 'Your local edits' : 'Custom academic calendar'}</p>
          {editing ? (
            <label className="tt-term-field">
              <span className="tt-field-label">Term name</span>
              <input
                className="input tt-term-input"
                value={term}
                onChange={(event) => save(event.target.value, subjects)}
                placeholder="Term name"
              />
            </label>
          ) : (
            <h3 className="tt-term">{term || 'Untitled term'}</h3>
          )}
        </div>
        <div className="tt-totals" aria-live="polite">
          <p className="tt-total">
            <strong>{total}</strong>
            <span>units</span>
          </p>
          <p className="tt-total">
            <strong>{subjects.length}</strong>
            <span>{subjects.length === 1 ? 'subject' : 'subjects'}</span>
          </p>
        </div>
      </div>

      <div className="tt-toolbar">
        <button
          type="button"
          className={editing ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
          onClick={() => setEditing((value) => !value)}
          aria-pressed={editing}
        >
          {editing ? 'Done editing' : 'Edit timetable'}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void copyYaml()}>
          Copy YAML
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setShowYaml((value) => !value)}
          aria-expanded={showYaml}
          aria-controls="tt-yaml"
        >
          {showYaml ? 'Hide YAML' : 'Show YAML'}
        </button>
        {local && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            Reset to site version
          </button>
        )}
        <p className="tt-status tiny" role="status" aria-live="polite">
          {status}
        </p>
      </div>

      <div className="tt-table-wrap">
        <table className="tt-table">
          <caption className="sr-only">{term || 'Semester'} timetable: subject, school and units</caption>
          <thead>
            <tr>
              <th scope="col" className="tt-col-num">
                #
              </th>
              <th scope="col">Subject</th>
              <th scope="col">School</th>
              <th scope="col" className="tt-col-units">
                Units
              </th>
              {editing && (
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {subjects.length === 0 && (
              <tr>
                <td colSpan={editing ? 5 : 4} className="tt-empty">
                  No subjects yet. Choose “Edit timetable” and add one.
                </td>
              </tr>
            )}
            {subjects.map((subject, index) => {
              const href = subject.code ? links[subject.code.trim().toLowerCase()] : undefined;
              const rowKey = `${index}-${subject.code}`;
              if (editing) {
                return (
                  <tr key={rowKey} className="tt-row is-editing">
                    <td className="tt-num tt-col-num">{pad(index + 1)}</td>
                    <td className="tt-subject">
                      <div className="tt-edit-grid">
                        <label className="tt-field tt-field-code">
                          <span className="tt-field-label">Code</span>
                          <input
                            className="input"
                            value={subject.code}
                            onChange={(event) => patchSubject(index, { code: event.target.value })}
                            placeholder="6.100A"
                          />
                        </label>
                        <label className="tt-field tt-field-grow">
                          <span className="tt-field-label">Title</span>
                          <input
                            className="input"
                            value={subject.title}
                            onChange={(event) => patchSubject(index, { title: event.target.value })}
                            placeholder="Subject title"
                          />
                        </label>
                        <label className="tt-field tt-field-grow">
                          <span className="tt-field-label">Note</span>
                          <input
                            className="input"
                            value={subject.note}
                            onChange={(event) => patchSubject(index, { note: event.target.value })}
                            placeholder="Optional note"
                          />
                        </label>
                      </div>
                    </td>
                    <td>
                      <label className="tt-field">
                        <span className="tt-field-label">School</span>
                        <input
                          className="input"
                          value={subject.school}
                          onChange={(event) => patchSubject(index, { school: event.target.value })}
                          placeholder="MIT"
                        />
                      </label>
                    </td>
                    <td>
                      <label className="tt-field tt-field-units">
                        <span className="tt-field-label">Units</span>
                        <input
                          className="input"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          value={subject.units === null ? '' : subject.units}
                          onChange={(event) => {
                            const raw = event.target.value.trim();
                            const value = raw === '' ? null : Math.max(0, Number(raw));
                            patchSubject(index, { units: value !== null && Number.isFinite(value) ? value : null });
                          }}
                          placeholder="—"
                        />
                      </label>
                    </td>
                    <td className="tt-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm tt-remove"
                        onClick={() => removeSubject(index)}
                        aria-label={`Remove ${subject.code || subject.title || `subject ${index + 1}`}`}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              }
              return (
                <tr key={rowKey} className="tt-row">
                  <td className="tt-num tt-col-num">{pad(index + 1)}</td>
                  <td className="tt-subject">
                    <p className="tt-subject-line">
                      {subject.code &&
                        (href ? (
                          <a className="tt-code tt-code-link" href={href}>
                            {subject.code}
                          </a>
                        ) : (
                          <span className="tt-code">{subject.code}</span>
                        ))}
                      <span className="tt-title">{subject.title || 'Untitled subject'}</span>
                    </p>
                    {subject.note && <p className="tt-note">{subject.note}</p>}
                  </td>
                  <td className="tt-school">{subject.school || '—'}</td>
                  <td className="tt-units tt-col-units">
                    {subject.units === null ? (
                      '—'
                    ) : (
                      <>
                        <strong>{subject.units}</strong>
                        <span> units</span>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="tt-add">
          <button type="button" className="btn btn-secondary btn-sm" onClick={addSubject}>
            + Add subject
          </button>
        </div>
      )}

      {showYaml && (
        <div className="tt-yaml" id="tt-yaml">
          <p className="tiny">Paste this into <code>content/semester.yaml</code> to make these edits permanent for every visitor.</p>
          <pre tabIndex={0}>{yaml}</pre>
        </div>
      )}

      <p className="tt-hint tiny">
        Edits save in this browser only. They stay on this device until you copy the YAML into <code>content/semester.yaml</code> and push.
      </p>
    </div>
  );
}
