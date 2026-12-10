import React, { useMemo, useState } from 'react';
import {
  Clock,
  Code2,
  FileText,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  MoreVertical,
  Plus,
} from 'lucide-react';
import { formatBytes } from '../lib/validation';
import type {
  ActivityLogItem,
  FileCategory,
  SubjectItem,
  WorkspaceFile,
} from '../types/workspace';

interface SubjectsViewProps {
  subjects: SubjectItem[];
  files: WorkspaceFile[];
  activityLogs: ActivityLogItem[];
  selectedSubjectId: number | null;
  onSelectSubjectId: (id: number) => void;
  searchQuery: string;
  onCreateSubject: () => void;
  onOpenFileInStudio: (file: WorkspaceFile) => void;
  onOpenFileActions: (file: WorkspaceFile) => void;
  onCreateFileInSubject: (subjectId: number) => void;
}

type SubjectFilter = 'all' | 'code' | 'web' | 'documents' | 'images';

export const SubjectsView: React.FC<SubjectsViewProps> = ({
  subjects,
  files,
  activityLogs,
  selectedSubjectId,
  onSelectSubjectId,
  searchQuery,
  onCreateSubject,
  onOpenFileInStudio,
  onOpenFileActions,
  onCreateFileInSubject,
}) => {
  const [filter, setFilter] = useState<SubjectFilter>('all');
  const [viewMode, setViewMode] = useState<'files' | 'activity'>('files');

  const activeSubject =
    subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0] ?? null;

  const subjectFiles = useMemo(() => {
    if (!activeSubject) return [];
    return files.filter((f) => {
      if (f.subjectId !== activeSubject.id) return false;
      if (
        searchQuery.trim() &&
        !f.fileName.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (filter === 'code') return f.fileType === 'code';
      if (filter === 'web') return f.fileType === 'web';
      if (filter === 'documents') return f.fileType === 'pdf' || f.fileType === 'docx';
      if (filter === 'images') return f.fileType === 'png';
      return true;
    });
  }, [activeSubject, files, filter, searchQuery]);

  const subjectActivities = useMemo(() => {
    if (!activeSubject) return [];
    const subjectFileIds = new Set(
      files.filter((f) => f.subjectId === activeSubject.id).map((f) => f.id),
    );
    return activityLogs.filter(
      (log) =>
        (log.fileId !== null && subjectFileIds.has(log.fileId)) ||
        log.fileName.includes(activeSubject.subjectCode),
    );
  }, [activeSubject, files, activityLogs]);

  const renderTypeIcon = (type: FileCategory) => {
    switch (type) {
      case 'code':
        return <Code2 className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />;
      case 'web':
        return <Globe className="w-4 h-4 text-teal-400" aria-hidden="true" />;
      case 'png':
        return <ImageIcon className="w-4 h-4 text-pink-400" aria-hidden="true" />;
      default:
        return <FileText className="w-4 h-4 text-orange-400" aria-hidden="true" />;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Subject Folder Directory */}
      <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5 flex flex-col">
        <div className="flex min-h-[44px] items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-[#2A313C]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
            Enrolled Subjects
          </h2>
          <button
            type="button"
            onClick={onCreateSubject}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
            Add Subject
          </button>
        </div>

        {subjects.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-slate-500 dark:text-[#8B949E]">
              No subjects added yet.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-1.5 flex-1">
            {subjects.map((sub) => {
              const isSelected = activeSubject?.id === sub.id;
              const count = files.filter((f) => f.subjectId === sub.id).length;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onSelectSubjectId(sub.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors duration-200 ${
                    isSelected
                      ? 'border-[#F5C451]/60 bg-[#F5C451]/10'
                      : 'border-transparent hover:bg-slate-50 dark:hover:bg-[#1C2128]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <FolderOpen
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isSelected ? 'text-[#F5C451]' : 'text-slate-400 dark:text-[#8B949E]'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3] truncate">
                        {sub.subjectName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#8B949E] truncate mt-0.5">
                        {sub.subjectCode} · {sub.semester}
                      </p>
                    </div>
                  </div>
                  <span className="ml-2 rounded-md bg-[#F5C451]/15 px-2 py-0.5 text-xs font-mono font-semibold text-[#9a6b00] dark:text-[#F5C451] tabular-nums shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Subject Contents & Previous Activity */}
      <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5 flex flex-col">
        {activeSubject ? (
          <>
            <div className="flex min-h-[44px] flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-[#2A313C] pb-4">
              <div>
                <p className="font-mono text-xs text-slate-500 dark:text-[#8B949E]">
                  {activeSubject.subjectCode} · {activeSubject.instructor}
                </p>
                <h3 className="mt-0.5 font-display text-xl font-bold text-slate-900 dark:text-[#E6EDF3]">
                  {activeSubject.subjectName}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setViewMode(viewMode === 'files' ? 'activity' : 'files')
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
                >
                  <Clock className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                  {viewMode === 'files' ? 'Previous Activity' : 'View Saved Items'}
                </button>
                <button
                  type="button"
                  onClick={() => onCreateFileInSubject(activeSubject.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold hover:brightness-105 transition-all whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  New Activity File
                </button>
              </div>
            </div>

            {viewMode === 'files' ? (
              <>
                {/* Category Filter Segmented Control */}
                <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-[#2A313C] p-1 w-fit">
                  {(
                    [
                      ['all', 'All Items'],
                      ['code', 'Codes'],
                      ['web', 'Websites'],
                      ['documents', 'Documents (PDF/DOCX)'],
                      ['images', 'Images (PNG)'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        filter === key
                          ? 'bg-[#F5C451]/15 text-[#9a6b00] dark:text-[#F5C451]'
                          : 'text-slate-600 dark:text-[#8B949E] hover:text-slate-900 dark:hover:text-[#E6EDF3]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {subjectFiles.length === 0 ? (
                  <div className="mt-8 rounded-xl border border-dashed border-slate-200 dark:border-[#2A313C] p-8 text-center">
                    <p className="text-sm font-medium text-slate-700 dark:text-[#E6EDF3]">
                      No items match this filter in {activeSubject.subjectCode}.
                    </p>
                    <button
                      type="button"
                      onClick={() => onCreateFileInSubject(activeSubject.id)}
                      className="mt-3 rounded-xl px-4 py-2 text-xs font-semibold hover:brightness-105"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      Create File in {activeSubject.subjectCode}
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-[#2A313C]">
                    {subjectFiles.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between gap-4 py-3 hover:bg-slate-50 dark:hover:bg-[#1C2128] rounded-xl px-2 -mx-2 transition-colors duration-200"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {renderTypeIcon(file.fileType)}
                          <div className="min-w-0">
                            <p className="font-mono text-sm font-medium text-slate-900 dark:text-[#E6EDF3] truncate">
                              {file.fileName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-[#8B949E] truncate tabular-nums">
                              {file.language.toUpperCase()} · {formatBytes(file.fileSize)} · Updated{' '}
                              {new Date(file.updatedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenFileInStudio(file)}
                            className="rounded-xl border border-slate-200 dark:border-[#2A313C] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
                          >
                            Edit File / Code
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenFileActions(file)}
                            aria-label={`More actions for ${file.fileName}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 dark:border-[#2A313C] text-slate-500 dark:text-[#8B949E] hover:border-[#F5C451]/60 hover:text-[#E6EDF3]"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-5 space-y-3">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-[#8B949E]">
                  Previous Activity Log for {activeSubject.subjectCode}
                </h4>
                {subjectActivities.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-[#8B949E] py-6">
                    No recorded edits or uploads yet for this subject.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-[#2A313C]">
                    {subjectActivities.map((act) => (
                      <div
                        key={act.id}
                        className="flex items-center justify-between py-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-[#E6EDF3]">
                            {act.actionType.toUpperCase()} ·{' '}
                            <span className="font-mono">{act.fileName}</span>
                          </p>
                          <p className="text-slate-500 dark:text-[#8B949E] mt-0.5">
                            {act.details}
                          </p>
                        </div>
                        <span className="font-mono text-slate-400 dark:text-[#8B949E] tabular-nums">
                          {new Date(act.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-500 dark:text-[#8B949E]">
            Select a subject folder to view items.
          </p>
        )}
      </div>
    </div>
  );
};
