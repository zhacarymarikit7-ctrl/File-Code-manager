import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  HardDrive,
  Info,
  Laptop,
  Share2,
  ShieldAlert,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch, parseApiJson } from '../lib/api';
import { formatBytes } from '../lib/validation';
import type {
  DeviceConnection,
  SubjectItem,
  WorkspaceFile,
} from '../types/workspace';

interface FileManagerViewProps {
  files: WorkspaceFile[];
  subjects: SubjectItem[];
  devices: DeviceConnection[];
  searchQuery: string;
  onRefresh: () => Promise<void>;
  onOpenFileInStudio: (file: WorkspaceFile) => void;
  onShowProperties: (file: WorkspaceFile) => void;
  onRenameFile: (file: WorkspaceFile) => void;
  onShareFile: (file: WorkspaceFile) => void;
}

type BridgePlatform = 'android' | 'windows' | 'macos';

const PLATFORM_META: Record<
  BridgePlatform,
  { label: string; explorer: string; defaultPath: string; defaultDevice: string }
> = {
  android: {
    label: 'Android File Manager',
    explorer: 'Android Storage Access',
    defaultPath: '/storage/emulated/0/Documents/Coursework',
    defaultDevice: 'Android Campus Tablet',
  },
  windows: {
    label: 'Windows File Explorer',
    explorer: 'Windows NTFS Sync Bridge',
    defaultPath: 'C:\\Users\\Zhacary\\Documents\\CodeVault',
    defaultDevice: 'Windows Lab Laptop',
  },
  macos: {
    label: 'macOS Finder',
    explorer: 'macOS Finder Folder Bridge',
    defaultPath: '/Users/zhacary/Documents/University',
    defaultDevice: 'MacBook Air',
  },
};

export const FileManagerView: React.FC<FileManagerViewProps> = ({
  files,
  subjects,
  devices,
  searchQuery,
  onRefresh,
  onOpenFileInStudio,
  onShowProperties,
  onRenameFile,
  onShareFile,
}) => {
  const [bridgeModal, setBridgeModal] = useState<BridgePlatform | null>(null);
  const [deviceName, setDeviceName] = useState('');
  const [folderPath, setFolderPath] = useState('');
  const [allowDataFiles, setAllowDataFiles] = useState(false);
  const [allowNetworkSync, setAllowNetworkSync] = useState(false);
  const [targetSubjectId, setTargetSubjectId] = useState<string>('');
  const [selectedUploadFile, setSelectedUploadFile] = useState<File | null>(null);
  const [bridgeError, setBridgeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openBridgeFor = (platform: BridgePlatform) => {
    const meta = PLATFORM_META[platform];
    setBridgeModal(platform);
    setDeviceName(meta.defaultDevice);
    setFolderPath(meta.defaultPath);
    setAllowDataFiles(false);
    setAllowNetworkSync(false);
    setSelectedUploadFile(null);
    setBridgeError(null);
    setTargetSubjectId(subjects[0] ? String(subjects[0].id) : '');
  };

  const handleBridgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bridgeModal) return;
    setBridgeError(null);

    if (!allowDataFiles || !allowNetworkSync) {
      setBridgeError(
        'Grant both "Allow Data Files Connected" and "Allow User File/Networks to Comply with Connect" permissions to sync files.',
      );
      return;
    }

    setBusy(true);
    try {
      const connRes = await apiFetch('/api/devices/connect', {
        method: 'POST',
        body: JSON.stringify({
          platform: bridgeModal,
          deviceName,
          folderPath,
          allowDataFiles,
          allowNetworkSync,
        }),
      });
      await parseApiJson(connRes);

      if (selectedUploadFile) {
        const formData = new FormData();
        formData.append('file', selectedUploadFile);
        if (targetSubjectId) formData.append('subjectId', targetSubjectId);
        formData.append('sourceDevice', PLATFORM_META[bridgeModal].label);

        const upRes = await apiFetch('/api/files/upload', {
          method: 'POST',
          body: formData,
        });
        await parseApiJson(upRes);
      }

      await onRefresh();
      setBridgeModal(null);
    } catch (err) {
      setBridgeError(
        err instanceof Error ? err.message : 'Failed to connect device folder.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (subjects[0]) formData.append('subjectId', String(subjects[0].id));
      formData.append('sourceDevice', 'Direct Local Upload');
      const res = await apiFetch('/api/files/upload', {
        method: 'POST',
        body: formData,
      });
      await parseApiJson(res);
      await onRefresh();
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleDownload = async (file: WorkspaceFile) => {
    const res = await apiFetch(`/api/files/${file.id}/content?download=1`);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (file: WorkspaceFile) => {
    const res = await apiFetch(`/api/files/${file.id}`, { method: 'DELETE' });
    await parseApiJson(res);
    await onRefresh();
  };

  const visibleFiles = useMemo(() => {
    return files.filter((f) => {
      if (
        searchQuery.trim() &&
        !f.fileName.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (typeFilter !== 'all' && f.fileType !== typeFilter) return false;
      return true;
    });
  }, [files, searchQuery, typeFilter]);

  const subjectLookup = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of subjects) map.set(s.id, `${s.subjectCode}`);
    return map;
  }, [subjects]);

  return (
    <div className="space-y-5">
      {/* Cross-Platform File Bridge Cards */}
      <section className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-[#2A313C]">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
              Cross-Platform Device & Folder Bridge
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8B949E]">
              Connect local storage from Android File Manager, Windows File Explorer, or macOS Finder with explicit compliance permissions.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleDirectUpload}
              accept=".js,.jsx,.ts,.tsx,.py,.c,.cpp,.h,.java,.sql,.json,.md,.txt,.html,.htm,.css,.pdf,.docx,.png,.jpg,.jpeg"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold hover:brightness-105 transition-all whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Quick Upload File
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {(
            [
              {
                id: 'android',
                icon: Smartphone,
                title: 'Android File Manager',
                desc: 'Bridge tablet or phone storage folders',
              },
              {
                id: 'windows',
                icon: Laptop,
                title: 'Windows File Explorer',
                desc: 'Sync Documents, labs & web builds',
              },
              {
                id: 'macos',
                icon: HardDrive,
                title: 'macOS Finder',
                desc: 'Import coursework from Mac folders',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const connected = devices.filter((d) => d.platform === item.id);
            return (
              <div
                key={item.id}
                className="cv-lift rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#0D1117] p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <Icon className="w-5 h-5 text-[#F5C451]" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-[#8B949E] tabular-nums">
                      {connected.length > 0
                        ? `${connected.length} connected`
                        : 'Not bridged'}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8B949E]">
                    {item.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openBridgeFor(item.id)}
                  className="mt-4 w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] py-2 text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors"
                >
                  Connect & Import
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Encrypted File Table with Full File Action Menu */}
      <section className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#2A313C]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
            All Workspace Files ({visibleFiles.length})
          </h2>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-[#2A313C] p-1">
            {(['all', 'code', 'web', 'pdf', 'docx', 'png'] as const).map(
              (type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTypeFilter(type)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    typeFilter === type
                      ? 'bg-[#F5C451]/15 text-[#9a6b00] dark:text-[#F5C451]'
                      : 'text-slate-600 dark:text-[#8B949E] hover:text-slate-900 dark:hover:text-[#E6EDF3]'
                  }`}
                >
                  {type === 'all' ? 'All' : type.toUpperCase()}
                </button>
              ),
            )}
          </div>
        </div>

        {visibleFiles.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-[#8B949E]">
            No files match your search or category filter.
          </p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#2A313C] text-[11px] font-semibold text-slate-500 dark:text-[#8B949E]">
                  <th className="py-3 pr-4">File Name</th>
                  <th className="py-3 px-3">Subject</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Source Bridge</th>
                  <th className="py-3 px-3 text-right">Size</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2A313C] text-xs">
                {visibleFiles.map((file) => (
                  <tr
                    key={file.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#1C2128] transition-colors"
                  >
                    <td className="py-3 pr-4 font-mono font-medium text-slate-900 dark:text-[#E6EDF3]">
                      <button
                        type="button"
                        onClick={() => onOpenFileInStudio(file)}
                        className="hover:text-[#F5C451] hover:underline text-left transition-colors"
                      >
                        {file.fileName}
                      </button>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-[#8B949E]">
                      {file.subjectId
                        ? subjectLookup.get(file.subjectId) || 'General'
                        : 'General'}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-[#E6EDF3]">
                      {file.fileType.toUpperCase()}
                    </td>
                    <td className="py-3 px-3 text-slate-500 dark:text-[#8B949E]">
                      {file.sourceDevice}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-[#E6EDF3]">
                      {formatBytes(file.fileSize)}
                    </td>
                    <td className="py-3 pl-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenFileInStudio(file)}
                          aria-label={`Open and save ${file.fileName}`}
                          title="Save / Edit in Studio"
                          className="inline-flex h-8 px-2.5 items-center rounded-lg border border-slate-200 dark:border-[#2A313C] font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onRenameFile(file)}
                          aria-label={`Rename ${file.fileName}`}
                          title="Rename"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2A313C] text-slate-600 dark:text-[#8B949E] hover:border-[#F5C451]/60 hover:text-[#E6EDF3]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onShowProperties(file)}
                          aria-label={`Info and properties for ${file.fileName}`}
                          title="Info & Properties"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2A313C] text-slate-600 dark:text-[#8B949E] hover:border-[#F5C451]/60 hover:text-[#E6EDF3]"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(file)}
                          aria-label={`Download ${file.fileName}`}
                          title="Download"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2A313C] text-slate-600 dark:text-[#8B949E] hover:border-[#F5C451]/60 hover:text-[#E6EDF3]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareFile(file)}
                          aria-label={`Share ${file.fileName} via Google Drive or Facebook`}
                          title="Share via Google Drive or Facebook"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2A313C] text-slate-600 dark:text-[#8B949E] hover:border-[#F5C451]/60 hover:text-[#E6EDF3]"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(file)}
                          aria-label={`Delete ${file.fileName}`}
                          title="Delete"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Permission Prompt & Device Bridge Modal */}
      {bridgeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bridge-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 shadow-2xl">
            <h3
              id="bridge-dialog-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-[#E6EDF3]"
            >
              Connect {PLATFORM_META[bridgeModal].label}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8B949E]">
              Grant device permissions below to safely link local folders and import academic files.
            </p>

            {bridgeError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{bridgeError}</span>
              </div>
            )}

            <form onSubmit={handleBridgeSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bridge-device-name" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                    Device Name
                  </label>
                  <input
                    id="bridge-device-name"
                    type="text"
                    required
                    value={deviceName}
                    onChange={(e) => setDeviceName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs text-slate-900 dark:text-[#E6EDF3]"
                  />
                </div>
                <div>
                  <label htmlFor="bridge-subject" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                    Target Subject Folder
                  </label>
                  <select
                    id="bridge-subject"
                    value={targetSubjectId}
                    onChange={(e) => setTargetSubjectId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 text-xs text-slate-900 dark:text-[#E6EDF3]"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.subjectCode} — {s.subjectName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="bridge-folder-path" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                  Local Folder Path
                </label>
                <input
                  id="bridge-folder-path"
                  type="text"
                  required
                  value={folderPath}
                  onChange={(e) => setFolderPath(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#E6EDF3]"
                />
              </div>

              <div>
                <label htmlFor="bridge-file-input" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                  Select File to Import (Optional)
                </label>
                <input
                  id="bridge-file-input"
                  type="file"
                  onChange={(e) => setSelectedUploadFile(e.target.files?.[0] ?? null)}
                  accept=".js,.jsx,.ts,.tsx,.py,.c,.cpp,.h,.java,.sql,.json,.md,.txt,.html,.htm,.css,.pdf,.docx,.png,.jpg,.jpeg"
                  className="w-full text-xs text-slate-600 dark:text-[#8B949E]"
                />
              </div>

              {/* Mandatory Permission Prompts */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] p-3.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDataFiles}
                    onChange={(e) => setAllowDataFiles(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#2A313C] accent-[#F5C451]"
                  />
                  <span className="text-xs font-medium text-slate-800 dark:text-[#E6EDF3]">
                    Allow Data Files Connected (Read and import selected academic files)
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowNetworkSync}
                    onChange={(e) => setAllowNetworkSync(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#2A313C] accent-[#F5C451]"
                  />
                  <span className="text-xs font-medium text-slate-800 dark:text-[#E6EDF3]">
                    Allow User File/Networks to Comply with Connect (Encrypted TLS transfer)
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBridgeModal(null)}
                  className="rounded-xl border border-slate-200 dark:border-[#2A313C] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl px-4 py-2 text-xs font-semibold hover:brightness-105"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  {busy ? 'Connecting...' : 'Authorize & Sync'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
