import React, { useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { apiFetch, parseApiJson } from '../lib/api';
import { formatBytes } from '../lib/validation';
import type { SubjectItem, WorkspaceFile } from '../types/workspace';

interface CreateFileModalProps {
  subjects: SubjectItem[];
  defaultSubjectId: number | null;
  onClose: () => void;
  onCreated: (file: WorkspaceFile) => Promise<void>;
}

const STARTER_TEMPLATES: Record<string, string> = {
  '.py': '# Python Lab File\n\ndef main():\n    print("Hello from CodeVault")\n\nif __name__ == "__main__":\n    main()\n',
  '.html': '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Web Lab</title>\n</head>\n<body>\n  <h1>Hello CodeVault Web</h1>\n</body>\n</html>\n',
  '.js': '// JavaScript Activity\nfunction solve(items) {\n  return items.length;\n}\nconsole.log(solve([1, 2, 3]));\n',
  '.cpp': '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "C++ Academic Lab" << endl;\n    return 0;\n}\n',
  '.sql': '-- PostgreSQL Lab Query\nSELECT table_name FROM information_schema.tables WHERE table_schema = \'public\';\n',
};

export const CreateFileModal: React.FC<CreateFileModalProps> = ({
  subjects,
  defaultSubjectId,
  onClose,
  onCreated,
}) => {
  const [fileName, setFileName] = useState('activity_lab.py');
  const [subjectId, setSubjectId] = useState<string>(
    defaultSubjectId
      ? String(defaultSubjectId)
      : subjects[0]
        ? String(subjects[0].id)
        : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fileName.trim()) {
      setError('Enter a file name with extension (e.g., lab1.py or index.html).');
      return;
    }

    const lower = fileName.trim().toLowerCase();
    const matchedExt = Object.keys(STARTER_TEMPLATES).find((ext) =>
      lower.endsWith(ext),
    );
    const content = matchedExt
      ? STARTER_TEMPLATES[matchedExt]
      : `// ${fileName.trim()}\n`;

    setSaving(true);
    try {
      const res = await apiFetch('/api/files', {
        method: 'POST',
        body: JSON.stringify({
          fileName: fileName.trim(),
          subjectId: subjectId ? Number(subjectId) : null,
          content,
          sourceDevice: 'Workspace Editor',
        }),
      });
      const data = await parseApiJson<{ file: WorkspaceFile }>(res);
      await onCreated(data.file);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create file.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-file-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 id="new-file-title" className="font-display text-lg font-bold text-slate-900 dark:text-[#E6EDF3]">
            Create New File
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-slate-400 dark:text-[#8B949E] hover:text-slate-600 dark:hover:text-[#E6EDF3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs text-rose-400 font-medium">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="new-file-name" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
              File Name & Extension
            </label>
            <input
              id="new-file-name"
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="e.g. quicksort.py, portfolio.html, query.sql"
              className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 font-mono text-sm text-slate-900 dark:text-[#E6EDF3] focus:outline-none focus:border-[#F5C451]"
            />
          </div>

          <div>
            <label htmlFor="new-file-subject" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
              Subject Folder
            </label>
            <select
              id="new-file-subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-sm text-slate-900 dark:text-[#E6EDF3] focus:outline-none focus:border-[#F5C451]"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subjectCode} — {s.subjectName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-[#2A313C] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl px-4 py-2 text-xs font-semibold hover:brightness-105"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              {saving ? 'Creating...' : 'Create & Open'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CreateSubjectModalProps {
  onClose: () => void;
  onCreated: () => Promise<void>;
}

export const CreateSubjectModal: React.FC<CreateSubjectModalProps> = ({
  onClose,
  onCreated,
}) => {
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [semester, setSemester] = useState('1st Semester 2026-2027');
  const [instructor, setInstructor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectCode.trim() || !subjectName.trim()) {
      setError('Subject code and name are required.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/api/subjects', {
        method: 'POST',
        body: JSON.stringify({
          subjectCode,
          subjectName,
          semester,
          instructor: instructor || 'Faculty Staff',
        }),
      });
      await parseApiJson(res);
      await onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add subject.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-subject-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 id="new-subject-title" className="font-display text-lg font-bold text-slate-900 dark:text-[#E6EDF3]">
            Add Major Subject Folder
          </h3>
          <button type="button" onClick={onClose} aria-label="Close modal">
            <X className="w-4 h-4 text-slate-400 dark:text-[#8B949E]" />
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="sub-code" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
              Subject Code
            </label>
            <input
              id="sub-code"
              type="text"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              placeholder="e.g. IT301"
              className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-sm text-slate-900 dark:text-[#E6EDF3]"
            />
          </div>
          <div>
            <label htmlFor="sub-name" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
              Subject Name
            </label>
            <input
              id="sub-name"
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g. Data Structures & Algorithms"
              className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-sm text-slate-900 dark:text-[#E6EDF3]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sub-sem" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                Semester
              </label>
              <input
                id="sub-sem"
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs text-slate-900 dark:text-[#E6EDF3]"
              />
            </div>
            <div>
              <label htmlFor="sub-inst" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                Instructor
              </label>
              <input
                id="sub-inst"
                type="text"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                placeholder="Prof. Santos"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs text-slate-900 dark:text-[#E6EDF3]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-[#2A313C] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl px-4 py-2 text-xs font-semibold hover:brightness-105"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              {saving ? 'Adding...' : 'Create Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const FilePropertiesModal: React.FC<{
  file: WorkspaceFile;
  subjectName: string;
  onClose: () => void;
}> = ({ file, subjectName, onClose }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="prop-title"
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
  >
    <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 shadow-2xl">
      <div className="flex items-center justify-between">
        <h3 id="prop-title" className="font-display text-lg font-bold text-slate-900 dark:text-[#E6EDF3]">
          File Info & Properties
        </h3>
        <button type="button" onClick={onClose} aria-label="Close modal">
          <X className="w-4 h-4 text-slate-400 dark:text-[#8B949E]" />
        </button>
      </div>
      <dl className="mt-4 divide-y divide-slate-100 dark:divide-[#2A313C] text-xs">
        {[
          ['File Name', file.fileName],
          ['Subject Folder', subjectName],
          ['Category / Language', `${file.fileType.toUpperCase()} (${file.language})`],
          ['MIME Type', file.mimeType],
          ['File Size', formatBytes(file.fileSize)],
          ['Source Device', file.sourceDevice],
          ['Encryption', 'AES-256-GCM Authenticated Vault'],
          ['Storage URI', file.storageUrl],
          ['Created', new Date(file.createdAt).toLocaleString()],
          ['Last Modified', new Date(file.updatedAt).toLocaleString()],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2.5">
            <dt className="font-medium text-slate-500 dark:text-[#8B949E]">{k}</dt>
            <dd className="font-mono text-right text-slate-900 dark:text-[#E6EDF3] break-all">
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-[#F5C451] px-4 py-2 text-xs font-semibold text-[#0D1117] hover:brightness-105"
        >
          Close
        </button>
      </div>
    </div>
  </div>
);

export const RenameFileModal: React.FC<{
  file: WorkspaceFile;
  onClose: () => void;
  onRenamed: () => Promise<void>;
}> = ({ file, onClose, onRenamed }) => {
  const [name, setName] = useState(file.fileName);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/files/${file.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ fileName: name.trim() }),
      });
      await parseApiJson(res);
      await onRenamed();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rename-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 shadow-2xl">
        <h3 id="rename-title" className="font-display text-base font-bold text-slate-900 dark:text-[#E6EDF3]">
          Rename File
        </h3>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="New file name"
            className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 font-mono text-sm text-slate-900 dark:text-[#E6EDF3]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-[#2A313C] px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl px-4 py-1.5 text-xs font-semibold hover:brightness-105"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              {saving ? 'Saving...' : 'Rename'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const ShareFileModal: React.FC<{
  file: WorkspaceFile;
  onClose: () => void;
  onShared: () => Promise<void>;
}> = ({ file, onClose, onShared }) => {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [sharedTarget, setSharedTarget] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const triggerShare = async (target: 'Google Drive' | 'Facebook') => {
    setBusy(true);
    try {
      const res = await apiFetch(`/api/files/${file.id}/share`, {
        method: 'POST',
        body: JSON.stringify({ target }),
      });
      const data = await parseApiJson<{ shareUrl: string; target: string }>(res);
      setShareUrl(data.shareUrl);
      setSharedTarget(data.target);
      await onShared();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 id="share-title" className="font-display text-base font-bold text-slate-900 dark:text-[#E6EDF3]">
            Share "{file.fileName}"
          </h3>
          <button type="button" onClick={onClose} aria-label="Close modal">
            <X className="w-4 h-4 text-slate-400 dark:text-[#8B949E]" />
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-[#8B949E]">
          Generate a signed academic share link and export via Google Drive or Facebook.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerShare('Google Drive')}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] py-2.5 text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
            Share via Google Drive
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerShare('Facebook')}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] py-2.5 text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
            Share via Facebook
          </button>
        </div>

        {shareUrl && (
          <div className="mt-4 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] p-3 space-y-2">
            <p className="text-[11px] font-semibold text-emerald-400">
              Share link prepared for {sharedTarget}
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label="Share link"
                className="flex-1 rounded-lg border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] px-2 py-1 font-mono text-[11px] text-slate-800 dark:text-[#E6EDF3]"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F5C451] px-2.5 py-1 text-[11px] font-semibold text-[#0D1117]"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
