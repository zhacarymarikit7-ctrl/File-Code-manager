import React from 'react';
import {
  ArrowUpRight,
  Clock,
  FilePlus2,
  Folder,
  HardDrive,
  Laptop,
  Smartphone,
  Upload,
} from 'lucide-react';
import { formatBytes } from '../lib/validation';
import type {
  ActiveTab,
  WorkspaceFile,
  WorkspaceOverview,
} from '../types/workspace';

interface DashboardHomeProps {
  overview: WorkspaceOverview;
  searchQuery: string;
  onNavigate: (tab: ActiveTab) => void;
  onOpenAddFiles: () => void;
  onOpenNewFile: () => void;
  onOpenFileInStudio: (file: WorkspaceFile) => void;
  onSelectSubject: (subjectId: number) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  overview,
  searchQuery,
  onNavigate,
  onOpenAddFiles,
  onOpenNewFile,
  onOpenFileInStudio,
  onSelectSubject,
}) => {
  const { user, subjects, files, activityLogs, devices, storage } = overview;
  const fullName = [user.firstName, user.middleName, user.lastName]
    .filter(Boolean)
    .join(' ');

  const filteredFiles = searchQuery.trim()
    ? files.filter((f) =>
        f.fileName.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : files;

  const storageCategories = [
    { key: 'code', label: 'Source Code', bytes: storage.byType.code, color: '#F5C451' },
    { key: 'web', label: 'Web Builds', bytes: storage.byType.web, color: '#2dd4bf' },
    { key: 'pdf', label: 'PDF Docs', bytes: storage.byType.pdf, color: '#fb923c' },
    { key: 'docx', label: 'DOCX Sheets', bytes: storage.byType.docx, color: '#94a3b8' },
    { key: 'png', label: 'Images (PNG/JPG)', bytes: storage.byType.png, color: '#f472b6' },
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: Two-Column Split (68% Left / 32% Right) */}
      <section className="grid grid-cols-1 lg:grid-cols-[68fr_32fr] gap-5 items-stretch">
        {/* Left Card — Hero Welcome Banner */}
        <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-[#8B949E] hc:text-[#F5C451]">
              {user.course} · {user.year} · {user.section}
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-[#E6EDF3] hc:text-white text-balance">
              Welcome back, {fullName || user.email}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-[#8B949E] hc:text-slate-200 max-w-2xl">
              Organize coursework, test web builds, and sync files across your devices.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
            <button
              type="button"
              onClick={onOpenAddFiles}
              className="cv-lift flex h-full items-center justify-between rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#0D1117] hc:bg-zinc-900 p-4 text-left hover:border-[#F5C451]/60"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                  Upload Files
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8B949E]">
                  From device or folder
                </p>
              </div>
              <Upload className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenNewFile}
              className="cv-lift flex h-full items-center justify-between rounded-xl bg-[#F5C451] p-4 text-left text-[#0D1117] hover:brightness-105"
            >
              <div>
                <p className="text-sm font-semibold">New Project</p>
                <p className="mt-0.5 text-xs text-[#0D1117]/80">
                  Start a code or web file
                </p>
              </div>
              <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('files')}
              className="cv-lift flex h-full items-center justify-between rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#0D1117] hc:bg-zinc-900 p-4 text-left hover:border-[#F5C451]/60"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                  Saved Library
                </p>
                <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-[#8B949E] tabular-nums">
                  {files.length} files stored
                </p>
              </div>
              <Clock className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right Card — Storage Overview */}
        <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5 flex flex-col justify-between">
          <div>
            <div className="flex min-h-[36px] items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2A313C]">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                Storage Overview
              </h3>
              <HardDrive className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />
            </div>

            <div className="mt-3.5 flex items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-bold text-slate-900 dark:text-[#E6EDF3] tabular-nums">
                {formatBytes(storage.usedBytes)}
              </span>
              <span className="text-xs text-slate-500 dark:text-[#8B949E] tabular-nums">
                of {formatBytes(storage.quotaBytes)} available
              </span>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0D1117]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(4, storage.usedPercent)}%`,
                  backgroundColor: '#F5C451',
                }}
              />
            </div>

            <div className="mt-4 space-y-2">
              {storageCategories.map((cat) => (
                <div
                  key={cat.key}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="flex items-center gap-2 text-slate-600 dark:text-[#8B949E]">
                    <span
                      className="h-2 w-2 rounded-sm shrink-0"
                      style={{ backgroundColor: cat.color }}
                      aria-hidden="true"
                    />
                    {cat.label}
                  </span>
                  <span className="font-mono font-medium text-slate-800 dark:text-[#E6EDF3] tabular-nums">
                    {formatBytes(cat.bytes)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-3.5 pt-3 border-t border-slate-100 dark:border-[#2A313C] text-xs text-slate-500 dark:text-[#8B949E] tabular-nums">
            Free space remaining: {formatBytes(storage.availableBytes)}
          </p>
        </div>
      </section>

      {/* Row 2: Three-Column Equal Grid (33.3% each) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Column 1 — Major Subject Folders */}
        <div className="cv-lift rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5 flex flex-col">
          <div className="flex min-h-[36px] items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2A313C]">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
              Major Subject Folders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('subjects')}
              className="text-xs font-semibold text-[#9a6b00] dark:text-[#F5C451] hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          <div className="mt-2 flex-1 divide-y divide-slate-100 dark:divide-[#2A313C]">
            {subjects.map((sub) => {
              const count = files.filter((f) => f.subjectId === sub.id).length;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onSelectSubject(sub.id)}
                  className="flex w-full items-center justify-between py-3 text-left hover:bg-slate-50 dark:hover:bg-[#1C2128] rounded-lg px-2 -mx-2 transition-colors duration-200"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3] truncate">
                      {sub.subjectName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8B949E] truncate mt-0.5">
                      {sub.subjectCode} · {sub.instructor}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F5C451]/15 px-2 py-0.5 font-mono text-xs font-semibold text-[#9a6b00] dark:text-[#F5C451] tabular-nums shrink-0">
                    <Folder className="w-3.5 h-3.5" aria-hidden="true" />
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 2 — Recent Coursework Files */}
        <div className="cv-lift rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5 flex flex-col">
          <div className="flex min-h-[36px] items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2A313C]">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
              Recent Coursework Files
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="text-xs font-semibold text-[#9a6b00] dark:text-[#F5C451] hover:underline whitespace-nowrap"
            >
              Open Studio
            </button>
          </div>

          {filteredFiles.length === 0 ? (
            <p className="mt-6 text-xs text-slate-500 dark:text-[#8B949E]">
              No matching files found. Create or upload a file to begin.
            </p>
          ) : (
            <div className="mt-2 flex-1 divide-y divide-slate-100 dark:divide-[#2A313C]">
              {filteredFiles.slice(0, 5).map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onOpenFileInStudio(file)}
                  className="flex w-full items-center justify-between py-3 text-left hover:bg-slate-50 dark:hover:bg-[#1C2128] rounded-lg px-2 -mx-2 transition-colors duration-200"
                >
                  <div className="min-w-0 pr-3">
                    <p className="font-mono text-xs sm:text-sm font-medium text-slate-900 dark:text-[#E6EDF3] truncate">
                      {file.fileName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8B949E] truncate mt-0.5 tabular-nums">
                      {file.fileType.toUpperCase()} · {formatBytes(file.fileSize)} · {file.sourceDevice}
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 dark:text-[#8B949E] shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Column 3 — Recent Activity & Devices */}
        <div className="cv-lift rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5 flex flex-col">
          <div className="flex min-h-[36px] items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2A313C]">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
              Recent Activity & Devices
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('files')}
              className="text-xs font-semibold text-[#9a6b00] dark:text-[#F5C451] hover:underline whitespace-nowrap"
            >
              Sync Bridge
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-[#8B949E] border-b border-slate-100 dark:border-[#2A313C] pb-3">
            {devices.length === 0 ? (
              <span>No external device folders connected yet</span>
            ) : (
              devices.slice(0, 2).map((dev) => {
                const DevIcon = dev.platform === 'android' ? Smartphone : Laptop;
                return (
                  <span key={dev.id} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-[#E6EDF3]">
                    <DevIcon className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                    {dev.deviceName}
                  </span>
                );
              })
            )}
          </div>

          <div className="mt-3 flex-1 space-y-2.5">
            {activityLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-[#E6EDF3] truncate">
                    {log.actionType.charAt(0).toUpperCase() + log.actionType.slice(1)}{' '}
                    <span className="font-mono">{log.fileName}</span>
                  </p>
                  <p className="text-slate-500 dark:text-[#8B949E] truncate">
                    {log.details}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 dark:text-[#8B949E] tabular-nums shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
