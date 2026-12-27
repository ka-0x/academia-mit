import { useEffect, useMemo, useRef, useState } from 'react';
import 'katex/dist/katex.min.css';
import { renderMarkdown } from '../lib/markdown';
import { DOCUMENT_KINDS, type DocumentKind, type WorkspaceDocument } from '../lib/workspace';

interface Props {
  doc: WorkspaceDocument;
  onSave: (markdown: string, snapshot?: boolean) => void;
  onSaveSnapshot: () => void;
  onRestore: (savedAt: string) => void;
  onKindChange: (kind: DocumentKind) => void;
  onAttach: (attachments: WorkspaceDocument['attachments']) => void;
}

const SNIPPETS: { label: string; before: string; after: string; placeholder?: string }[] = [
  { label: 'H2', before: '\n## ', after: '\n' },
  { label: 'Bold', before: '**', after: '**', placeholder: 'bold text' },
  { label: 'Italic', before: '*', after: '*', placeholder: 'italic text' },
  { label: 'Math', before: ' $', after: '$ ', placeholder: 'x^2 + y^2 = z^2' },
  { label: 'Block math', before: '\n$$\n', after: '\n$$\n', placeholder: '\\int_0^1 x^2 dx = \\frac{1}{3}' },
  { label: 'Code', before: '\n```python\n', after: '\n```\n', placeholder: 'print("hello")' },
  { label: 'Table', before: '\n| Concept | Evidence |\n| --- | --- |\n| ', after: ' | |\n' },
  { label: 'Quote', before: '\n> ', after: '\n' },
  { label: 'Link', before: '[', after: '](https://)', placeholder: 'label' },
  { label: 'Image', before: '![', after: '](https://)', placeholder: 'diagram' },
  { label: 'Footnote', before: '[^1]', after: '\n\n[^1]: ', placeholder: 'source note' },
];

export default function AcademicEditor({ doc, onSave, onSaveSnapshot, onRestore, onKindChange, onAttach }: Props) {
  const [draft, setDraft] = useState(doc.markdown);
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<'split' | 'write' | 'read'>('split');
  const [showVersions, setShowVersions] = useState(false);
  const [savedLabel, setSavedLabel] = useState('Saved');
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | null>(null);
  const docId = doc.id;

  // Reset draft when a different document is opened.
  useEffect(() => {
    setDraft(doc.markdown);
    setDirty(false);
    setSavedLabel('Saved');
  }, [docId]);

  // Debounced autosave plus periodic snapshot when content changed.
  useEffect(() => {
    if (!dirty) return;
    setSavedLabel('Saving…');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      onSave(draft, false);
      setDirty(false);
      setSavedLabel(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    }, 700);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [draft, dirty]);

  // Save on tab hide so drafts survive closing the page.
  useEffect(() => {
    const flush = () => {
      if (dirty) onSave(draft, false);
    };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, [draft, dirty]);

  const previewHtml = useMemo(() => renderMarkdown(draft), [draft]);

  const wrapSelection = (before: string, after: string, placeholder?: string) => {
    const area = areaRef.current;
    if (!area) return;
    const start = area.selectionStart;
    const end = area.selectionEnd;
    const selected = draft.slice(start, end) || placeholder || '';
    const next = draft.slice(0, start) + before + selected + after + draft.slice(end);
    setDraft(next);
    setDirty(true);
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertBlock = (before: string, after: string, placeholder?: string) => {
    const area = areaRef.current;
    const pos = area ? area.selectionEnd : draft.length;
    const text = placeholder || '';
    setDraft(draft.slice(0, pos) + before + text + after + draft.slice(pos));
    setDirty(true);
    requestAnimationFrame(() => {
      if (!area) return;
      area.focus();
      area.setSelectionRange(pos + before.length, pos + before.length + text.length);
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSave(draft, false);
      onSaveSnapshot();
      setDirty(false);
      setSavedLabel(`Snapshot saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      wrapSelection('**', '**', 'bold text');
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const area = e.currentTarget;
      const start = area.selectionStart;
      setDraft(draft.slice(0, start) + '  ' + draft.slice(area.selectionEnd));
      setDirty(true);
      requestAnimationFrame(() => area.setSelectionRange(start + 2, start + 2));
    }
  };

  const onFiles = (files: FileList | null) => {
    if (!files) return;
    const accepted: NonNullable<WorkspaceDocument['attachments']> = [];
    for (const file of Array.from(files).slice(0, 5)) {
      if (file.size > 2 * 1024 * 1024) {
        alert(`${file.name} is larger than 2 MB. Put large files in the repository instead.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        accepted.push({ name: file.name, type: file.type || 'application/octet-stream', size: file.size, dataUrl: String(reader.result) });
        if (accepted.length > 0) onAttach([...(doc.attachments ?? []), ...accepted]);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="ws-editor">
      <div className="ws-editor-bar">
        <div className="ws-editor-tools" role="toolbar" aria-label="Formatting">
          {SNIPPETS.map((s) => (
            <button
              key={s.label}
              type="button"
              className="ws-tool"
              title={s.label}
              onClick={() => (s.before.startsWith('\n') || s.label === 'Footnote' ? insertBlock(s.before, s.after, s.placeholder) : wrapSelection(s.before, s.after, s.placeholder))}
            >
              {s.label}
            </button>
          ))}
          <label className="ws-tool ws-tool-select">
            Kind
            <select value={doc.kind} onChange={(e) => onKindChange(e.target.value as DocumentKind)} aria-label="Document kind">
              {DOCUMENT_KINDS.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="ws-tool">
            Attach
            <input type="file" hidden multiple onChange={(e) => onFiles(e.target.files)} />
          </label>
        </div>
        <div className="ws-editor-bar-right">
          <span className={`ws-save ${dirty ? 'is-dirty' : ''}`} role="status">{dirty ? 'Saving…' : savedLabel}</span>
          <button type="button" className="ws-tool" onClick={() => setMode(mode === 'split' ? 'write' : mode === 'write' ? 'read' : 'split')}>
            {mode === 'split' ? 'Write only' : mode === 'write' ? 'Read only' : 'Split view'}
          </button>
          <button type="button" className="ws-tool" onClick={onSaveSnapshot}>Snapshot</button>
          <button type="button" className="ws-tool" onClick={() => setShowVersions(!showVersions)} aria-expanded={showVersions}>
            History ({doc.versions.length})
          </button>
        </div>
      </div>

      {showVersions && (
        <div className="ws-versions">
          {doc.versions.length === 0 ? (
            <p className="tiny faint">No snapshots yet. Press Snapshot or Ctrl+S to keep a version.</p>
          ) : (
            <ul>
              {doc.versions.map((v) => (
                <li key={v.savedAt}>
                  <span className="mono tiny">{new Date(v.savedAt).toLocaleString()}</span>
                  <span className="tiny faint"> · {v.markdown.length} chars</span>
                  <button type="button" className="ws-link" onClick={() => { onRestore(v.savedAt); setDraft(v.markdown); setDirty(false); }}>
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={`ws-editor-panes mode-${mode}`}>
        {mode !== 'read' && (
          <textarea
            ref={areaRef}
            className="ws-textarea"
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setDirty(true); }}
            onKeyDown={onKeyDown}
            spellCheck
            placeholder={'Write your notes here. Markdown and LaTeX work.\n\nExample: the derivative of $x^2$ is $2x$.\n\n```python\nfor i in range(3):\n    print(i)\n```'}
            aria-label="Markdown and LaTeX editor"
          />
        )}
        {mode !== 'write' && (
          <div className="ws-preview md" aria-label="Preview">
            {draft.trim() ? <div dangerouslySetInnerHTML={{ __html: previewHtml }} /> : <p className="tiny faint">Preview appears here. Your work stays private until you publish it.</p>}
          </div>
        )}
      </div>

      {doc.attachments && doc.attachments.length > 0 && (
        <div className="ws-attachments">
          <p className="card-kicker">Attachments</p>
          <ul>
            {doc.attachments.map((a, idx) => (
              <li key={`${a.name}-${idx}`}>
                {a.type.startsWith('image/') ? (
                  <img src={a.dataUrl} alt={a.name} className="ws-attachment-img" />
                ) : (
                  <a className="ws-link" href={a.dataUrl} download={a.name}>{a.name}</a>
                )}
                <button
                  type="button"
                  className="ws-link"
                  onClick={() => onAttach((doc.attachments ?? []).filter((_, i) => i !== idx))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <p className="tiny faint">Attachments stay in this browser. Use GitHub or the repository for durable files.</p>
        </div>
      )}
    </div>
  );
}
