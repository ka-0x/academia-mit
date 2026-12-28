import { useEffect, useMemo, useRef, useState } from 'react';
import { withBase } from '../lib/url';
import {
  CATEGORY_LABELS,
  EXTRACURRICULAR_CATEGORIES,
  buildManualEvent,
  findDuplicate,
  loadCustomEvents,
  parseInvite,
  saveCustomEvents,
  validateManualEvent,
  type ActivityEvent,
  type ManualEventInput,
} from '../lib/activities';
import '../styles/extracurricular.css';

const EMPTY: ManualEventInput = {
  title: '',
  organizer: '',
  category: 'hackathon',
  date: '',
  startTime: '',
  endTime: '',
  timezone: 'Africa/Nairobi',
  location: '',
  meetingUrl: '',
  description: '',
  registrationUrl: '',
  websiteUrl: '',
  notes: '',
};

function defaultTz(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Nairobi';
  } catch {
    return 'Africa/Nairobi';
  }
}

function localDateTime(iso: string, tz: string): { date: string; time: string } {
  try {
    const d = new Date(iso);
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    return { date, time };
  } catch {
    return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
  }
}

function fmtRange(ev: ActivityEvent): string {
  const start = new Date(ev.start);
  const end = new Date(ev.end);
  const tz = defaultTz();
  const day = start.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const s = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const e = end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${day} · ${s}–${e} (${tz})`;
}

export default function ExtracurricularEvents() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [academic, setAcademic] = useState<ActivityEvent[]>([]);
  const [form, setForm] = useState<ManualEventInput>({ ...EMPTY, timezone: defaultTz() });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [pendingDuplicate, setPendingDuplicate] = useState<{ candidate: ActivityEvent; existing: ActivityEvent; editingId: string | null } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    events: ActivityEvent[];
    selected: Record<string, boolean>;
    warnings: string[];
    duplicates: Record<string, string>;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => setEvents(loadCustomEvents());

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener('activities-changed', onChange);
    window.addEventListener('storage', onChange);
    fetch(withBase('/activity-events.json'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.events)) setAcademic(data.events);
      })
      .catch(() => undefined);
    return () => {
      window.removeEventListener('activities-changed', onChange);
      window.removeEventListener('storage', onChange);
    };
  }, []);

  const upcoming = useMemo(
    () => [...events].sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    [events],
  );

  const setField = (key: keyof ManualEventInput, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '' }));
    setPendingDuplicate(null);
  };

  const startCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY, timezone: defaultTz() });
    setErrors({});
    setPendingDuplicate(null);
    setShowForm(true);
    setStatus(null);
  };

  const startEdit = (ev: ActivityEvent) => {
    const tz = defaultTz();
    const s = localDateTime(ev.start, tz);
    const e = localDateTime(ev.end, tz);
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      organizer: ev.organizer ?? '',
      category: ev.category in CATEGORY_LABELS ? ev.category : 'other',
      date: s.date,
      startTime: s.time,
      endTime: e.time,
      timezone: tz,
      location: ev.location ?? '',
      meetingUrl: ev.meetingUrl ?? '',
      description: ev.description ?? '',
      registrationUrl: ev.registrationUrl ?? '',
      websiteUrl: ev.websiteUrl ?? '',
      notes: ev.notes ?? '',
    });
    setErrors({});
    setPendingDuplicate(null);
    setShowForm(true);
    setStatus(null);
  };

  const commitSave = (event: ActivityEvent, editing: string | null) => {
    const current = loadCustomEvents();
    const next = editing
      ? current.map((e) => (e.id === editing ? { ...event, id: e.id, uid: e.uid, source: e.source, createdAt: Date.now() } : e))
      : [...current, event];
    saveCustomEvents(next);
    setShowForm(false);
    setEditingId(null);
    setPendingDuplicate(null);
    setForm({ ...EMPTY, timezone: defaultTz() });
    setStatus({ text: editing ? 'Event updated. Reminders are recalculated from the new time.' : 'Event created and added to the calendar.' });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateManualEvent(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const candidate = buildManualEvent(form);
    const existing = [...loadCustomEvents().filter((x) => x.id !== editingId), ...academic];
    const dup = findDuplicate(candidate, existing);
    if (dup) {
      setPendingDuplicate({ candidate, existing: dup, editingId });
      return;
    }
    commitSave(candidate, editingId);
  };

  const onDelete = (ev: ActivityEvent) => {
    const next = loadCustomEvents().filter((e) => e.id !== ev.id);
    saveCustomEvents(next);
    setDeleteId(null);
    setStatus({ text: `Deleted “${ev.title}”. Its reminders were removed.` });
  };

  const onFile = async (file: File | null) => {
    if (!file) return;
    setPreview(null);
    if (file.size > 512 * 1024) {
      setStatus({ text: 'The file is larger than 512 KB.', error: true });
      return;
    }
    const text = await file.text();
    const result = parseInvite(text);
    if (result.error) {
      setStatus({ text: result.error, error: true });
      return;
    }
    const existing = [...loadCustomEvents(), ...academic];
    const duplicates: Record<string, string> = {};
    const selected: Record<string, boolean> = {};
    for (const ev of result.events) {
      const dup = findDuplicate(ev, existing);
      if (dup) duplicates[ev.id] = `${dup.title} (${fmtRange(dup)})`;
      selected[ev.id] = !dup;
    }
    setPreview({ events: result.events, selected, warnings: result.warnings, duplicates });
    setStatus(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const confirmImport = () => {
    if (!preview) return;
    const existing = loadCustomEvents();
    let added = 0;
    let skipped = 0;
    const next = [...existing];
    for (const ev of preview.events) {
      if (!preview.selected[ev.id]) continue;
      if (findDuplicate(ev, [...next, ...academic])) {
        skipped += 1;
        continue;
      }
      next.push(ev);
      added += 1;
    }
    saveCustomEvents(next);
    setPreview(null);
    setStatus({
      text: `Imported ${added} event${added === 1 ? '' : 's'}${skipped ? `; skipped ${skipped} duplicate${skipped === 1 ? '' : 's'}` : ''}. Reminders are scheduled from the event times.`,
    });
  };

  return (
    <div className="xe">
      <div className="xe-toolbar">
        <p className="tiny faint grow" style={{ margin: 0 }}>
          Extracurricular events are stored in this browser and share the same activity panel and reminders as the academic calendar.
        </p>
        <button type="button" className="btn btn-primary btn-sm" onClick={startCreate}>
          + Add event
        </button>
        <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
          Import .ics
          <input
            ref={fileRef}
            type="file"
            accept=".ics,text/calendar"
            style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
            onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      {status && (
        <p className={`xe-status${status.error ? ' is-error' : ''}`} role="status">
          {status.text}
        </p>
      )}

      {preview && (
        <div className="xe-panel">
          <div className="xe-item-head" style={{ marginBottom: '0.5rem' }}>
            <strong>Review import</strong>
            <span className="tiny faint">{preview.events.length} event(s) found</span>
          </div>
          {preview.warnings.map((w, i) => (
            <p key={i} className="xe-status" style={{ marginBottom: '0.5rem' }}>
              {w}
            </p>
          ))}
          <div className="xe-preview">
            {preview.events.map((ev) => {
              const dup = preview.duplicates[ev.id];
              return (
                <label key={ev.id} className="xe-check">
                  <input
                    type="checkbox"
                    checked={Boolean(preview.selected[ev.id])}
                    disabled={Boolean(dup)}
                    onChange={(e) =>
                      setPreview((p) => (p ? { ...p, selected: { ...p.selected, [ev.id]: e.target.checked } } : p))
                    }
                  />
                  <span>
                    <strong>{ev.title}</strong>
                    {dup && <span className="xe-badge is-dup" style={{ marginLeft: 6 }}>Duplicate</span>}
                    <span className="xe-item-meta" style={{ display: 'block' }}>
                      {fmtRange(ev)}
                      {ev.organizer ? ` · ${ev.organizer}` : ''}
                      {ev.location ? ` · ${ev.location}` : ''}
                    </span>
                    {dup && <span className="xe-error">Already in your calendar: {dup}. This copy is skipped.</span>}
                    {ev.recurrence && <span className="xe-hint" style={{ display: 'block' }}>{ev.recurrence}</span>}
                  </span>
                </label>
              );
            })}
          </div>
          <div className="xe-actions" style={{ marginTop: '0.7rem' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={confirmImport}>
              Confirm import
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <form className="xe-panel xe-form" onSubmit={onSubmit} noValidate>
          <div className="xe-item-head" style={{ justifyContent: 'space-between' }}>
            <strong>{editingId ? 'Edit event' : 'New extracurricular event'}</strong>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowForm(false)}>
              Close
            </button>
          </div>
          <div className="xe-grid">
            <div className="xe-field">
              <label htmlFor="xe-title">Event title *</label>
              <input id="xe-title" value={form.title} aria-invalid={Boolean(errors.title)} onChange={(e) => setField('title', e.target.value)} />
              {errors.title && <p className="xe-error">{errors.title}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-organizer">Organizer</label>
              <input
                id="xe-organizer"
                value={form.organizer}
                aria-invalid={Boolean(errors.organizer)}
                placeholder="Google Developer Group, university, company…"
                onChange={(e) => setField('organizer', e.target.value)}
              />
              {errors.organizer && <p className="xe-error">{errors.organizer}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-category">Category *</label>
              <select id="xe-category" value={form.category} aria-invalid={Boolean(errors.category)} onChange={(e) => setField('category', e.target.value)}>
                {EXTRACURRICULAR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
              {errors.category && <p className="xe-error">{errors.category}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-date">Date *</label>
              <input id="xe-date" type="date" value={form.date} aria-invalid={Boolean(errors.date)} onChange={(e) => setField('date', e.target.value)} />
              {errors.date && <p className="xe-error">{errors.date}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-start">Start time *</label>
              <input id="xe-start" type="time" value={form.startTime} aria-invalid={Boolean(errors.startTime)} onChange={(e) => setField('startTime', e.target.value)} />
              {errors.startTime && <p className="xe-error">{errors.startTime}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-end">End time *</label>
              <input id="xe-end" type="time" value={form.endTime} aria-invalid={Boolean(errors.endTime)} onChange={(e) => setField('endTime', e.target.value)} />
              {errors.endTime && <p className="xe-error">{errors.endTime}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-tz">Time zone *</label>
              <input
                id="xe-tz"
                value={form.timezone}
                list="xe-tz-list"
                aria-invalid={Boolean(errors.timezone)}
                placeholder="Africa/Nairobi"
                onChange={(e) => setField('timezone', e.target.value)}
              />
              <datalist id="xe-tz-list">
                {['UTC', 'Africa/Nairobi', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Asia/Kolkata', 'Asia/Singapore'].map((tz) => (
                  <option key={tz} value={tz} />
                ))}
              </datalist>
              {errors.timezone && <p className="xe-error">{errors.timezone}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-location">Location</label>
              <input id="xe-location" value={form.location} placeholder="Room, venue or city" onChange={(e) => setField('location', e.target.value)} />
            </div>
            <div className="xe-field">
              <label htmlFor="xe-meeting">Meeting link</label>
              <input id="xe-meeting" value={form.meetingUrl} placeholder="https://…" aria-invalid={Boolean(errors.meetingUrl)} onChange={(e) => setField('meetingUrl', e.target.value)} />
              {errors.meetingUrl && <p className="xe-error">{errors.meetingUrl}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-reg">Registration link</label>
              <input id="xe-reg" value={form.registrationUrl} placeholder="https://…" aria-invalid={Boolean(errors.registrationUrl)} onChange={(e) => setField('registrationUrl', e.target.value)} />
              {errors.registrationUrl && <p className="xe-error">{errors.registrationUrl}</p>}
            </div>
            <div className="xe-field">
              <label htmlFor="xe-web">Event website</label>
              <input id="xe-web" value={form.websiteUrl} placeholder="https://…" aria-invalid={Boolean(errors.websiteUrl)} onChange={(e) => setField('websiteUrl', e.target.value)} />
              {errors.websiteUrl && <p className="xe-error">{errors.websiteUrl}</p>}
            </div>
          </div>
          <div className="xe-field">
            <label htmlFor="xe-desc">Description</label>
            <textarea id="xe-desc" value={form.description} aria-invalid={Boolean(errors.description)} onChange={(e) => setField('description', e.target.value)} />
            {errors.description && <p className="xe-error">{errors.description}</p>}
          </div>
          <div className="xe-field">
            <label htmlFor="xe-notes">Additional notes</label>
            <textarea id="xe-notes" value={form.notes} style={{ minHeight: 60 }} aria-invalid={Boolean(errors.notes)} onChange={(e) => setField('notes', e.target.value)} />
            {errors.notes && <p className="xe-error">{errors.notes}</p>}
          </div>
          {pendingDuplicate && (
            <div className="xe-status is-error" role="alert">
              This looks like an existing event: “{pendingDuplicate.existing.title}” on {fmtRange(pendingDuplicate.existing)}. It was not
              saved. Cancel to review the existing event, or save anyway if it is different.
              <div className="xe-actions" style={{ marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPendingDuplicate(null)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => commitSave(pendingDuplicate.candidate, pendingDuplicate.editingId)}>
                  Save anyway
                </button>
              </div>
            </div>
          )}
          <div className="xe-actions">
            <button type="submit" className="btn btn-primary btn-sm">
              {editingId ? 'Save changes' : 'Create event'}
            </button>
            <span className="xe-hint">Reminders: 72, 36, 24, 12, 6, 3 and 1 hour before the start.</span>
          </div>
        </form>
      )}

      <div className="xe-panel">
        <div className="xe-item-head" style={{ justifyContent: 'space-between', marginBottom: '0.6rem' }}>
          <strong>My extracurricular events</strong>
          <span className="tiny faint">{upcoming.length} saved</span>
        </div>
        {upcoming.length === 0 ? (
          <p className="tiny faint" style={{ margin: 0 }}>
            No extracurricular events yet. Add one above or import an .ics invitation. They will appear in the calendar, the activity panel and reminders.
          </p>
        ) : (
          <ul className="xe-list">
            {upcoming.map((ev) => (
              <li key={ev.id} className="xe-item">
                <div className="xe-item-head">
                  <span className="xe-badge">{CATEGORY_LABELS[ev.category] ?? ev.category}</span>
                  {ev.source === 'ics' && <span className="xe-badge">ICS import</span>}
                  <h3 className="xe-item-title">{ev.title}</h3>
                </div>
                <p className="xe-item-meta">
                  {fmtRange(ev)}
                  {ev.organizer ? ` · ${ev.organizer}` : ''}
                  {ev.location ? ` · ${ev.location}` : ''}
                </p>
                {ev.description && <p className="xe-item-meta">{ev.description}</p>}
                {ev.notes && <p className="xe-item-meta">Notes: {ev.notes}</p>}
                <div className="xe-item-links">
                  {ev.meetingUrl && <a href={ev.meetingUrl} target="_blank" rel="noopener noreferrer">Meeting link</a>}
                  {ev.registrationUrl && <a href={ev.registrationUrl} target="_blank" rel="noopener noreferrer">Register</a>}
                  {ev.websiteUrl && <a href={ev.websiteUrl} target="_blank" rel="noopener noreferrer">Event website</a>}
                </div>
                <div className="xe-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEdit(ev)}>
                    Edit
                  </button>
                  {deleteId === ev.id ? (
                    <>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => onDelete(ev)}>
                        Confirm delete
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteId(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteId(ev.id)}>
                      Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
