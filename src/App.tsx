/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { apiFetch, parseApiJson, setInMemoryAuthToken } from './lib/api';
import { auth, logOutFirebase } from './lib/firebase';
import { OfflineIndicator } from './hooks/usePWAInstall';
import { OnboardingView } from './components/OnboardingView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardHome } from './components/DashboardHome';
import { SubjectsView } from './components/SubjectsView';
import { CodeStudioView } from './components/CodeStudioView';
import { FileManagerView } from './components/FileManagerView';
import { SettingsView } from './components/SettingsView';
import {
  CreateFileModal,
  CreateSubjectModal,
  FilePropertiesModal,
  RenameFileModal,
  ShareFileModal,
} from './components/Modals';
import type {
  ActiveTab,
  SavedAccountMeta,
  ThemePreference,
  WorkspaceFile,
  WorkspaceOverview,
} from './types/workspace';

const SAVED_ACCOUNTS_KEY = 'acad_saved_accounts';
const OFFLINE_CACHE_KEY = 'acad_offline_overview';

const DEFAULT_UI_THEME: ThemePreference = {
  mode: 'dark',
  accent: '#F5C451',
  fontSize: 15,
  customAttachment: 'minimal',
};

function getAccentInk(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0D1117';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#0D1117' : '#ffffff';
}

function applyThemeToDocument(pref: ThemePreference) {
  const root = document.documentElement;
  root.classList.remove('dark', 'high-contrast');
  if (pref.mode === 'dark') {
    root.classList.add('dark');
  } else if (pref.mode === 'high-contrast') {
    root.classList.add('dark', 'high-contrast');
  }
  const accent = pref.accent || '#F5C451';
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-ink', getAccentInk(accent));
  root.style.setProperty('--ui-font-size', `${pref.fontSize || 15}px`);
}

function loadSavedAccounts(): SavedAccountMeta[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as SavedAccountMeta[]) : [];
  } catch {
    return [];
  }
}

function recordSavedAccount(overview: WorkspaceOverview) {
  const list = loadSavedAccounts();
  const fullName =
    [overview.user.firstName, overview.user.lastName].filter(Boolean).join(' ') ||
    overview.user.email;
  const meta: SavedAccountMeta = {
    email: overview.user.email,
    fullName,
    course: overview.user.course,
    yearSection: `${overview.user.year} ${overview.user.section}`.trim(),
  };
  const next = [meta, ...list.filter((a) => a.email !== meta.email)].slice(0, 5);
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota issues
  }
  return next;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [overview, setOverview] = useState<WorkspaceOverview | null>(null);
  const [googleOnboarding, setGoogleOnboarding] = useState<{
    needed: boolean;
    email: string;
  }>({ needed: false, email: '' });

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [activeStudioFileId, setActiveStudioFileId] = useState<number | null>(null);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountMeta[]>(() =>
    loadSavedAccounts(),
  );
  const [switchPrefillEmail, setSwitchPrefillEmail] = useState<string | undefined>(
    undefined,
  );

  // Modals state
  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [newFileSubjectId, setNewFileSubjectId] = useState<number | null>(null);
  const [showNewSubjectModal, setShowNewSubjectModal] = useState(false);
  const [propertiesFile, setPropertiesFile] = useState<WorkspaceFile | null>(null);
  const [renameFile, setRenameFile] = useState<WorkspaceFile | null>(null);
  const [shareFile, setShareFile] = useState<WorkspaceFile | null>(null);

  const hydrateOverview = useCallback((next: WorkspaceOverview) => {
    setOverview(next);
    setGoogleOnboarding({ needed: false, email: '' });
    applyThemeToDocument(next.user.themePreference);
    const updatedList = recordSavedAccount(next);
    setSavedAccounts(updatedList);
    try {
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const res = await apiFetch('/api/auth/session');
    const data = await parseApiJson<{
      authenticated?: boolean;
      needsOnboarding?: boolean;
      email?: string;
      overview?: WorkspaceOverview;
    }>(res);
    if (!data.authenticated) {
      setOverview(null);
      return;
    }
    if (data.needsOnboarding) {
      setGoogleOnboarding({ needed: true, email: data.email || '' });
      setOverview(null);
      return;
    }
    if (data.overview) {
      hydrateOverview(data.overview);
    }
  }, [hydrateOverview]);

  useEffect(() => {
    let active = true;
    applyThemeToDocument(DEFAULT_UI_THEME);

    const init = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1') {
          const demoRes = await apiFetch('/api/auth/demo', { method: 'POST' });
          if (demoRes.ok) {
            const demoData = await parseApiJson<{
              token: string;
              overview: WorkspaceOverview;
            }>(demoRes);
            if (!active) return;
            setInMemoryAuthToken(demoData.token);
            hydrateOverview(demoData.overview);
            setBooting(false);
            return;
          }
        }

        await refreshWorkspace();
      } catch {
        // Offline PWA cache fallback if network is down
        if (!navigator.onLine) {
          try {
            const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
            if (cached && active) {
              hydrateOverview(JSON.parse(cached) as WorkspaceOverview);
            }
          } catch {
            // ignore
          }
        }
      } finally {
        if (active) setBooting(false);
      }
    };

    const unsub = onAuthStateChanged(auth, () => {
      // Firebase readiness listener
    });

    void init();
    return () => {
      active = false;
      unsub();
    };
  }, [hydrateOverview, refreshWorkspace]);

  const handleLogout = async () => {
    setInMemoryAuthToken(null);
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    await logOutFirebase().catch(() => {});
    setOverview(null);
    setSwitchPrefillEmail(undefined);
    setGoogleOnboarding({ needed: false, email: '' });
  };

  const handleSwitchAccountRequest = async (email?: string) => {
    await handleLogout();
    setSwitchPrefillEmail(email || '');
  };

  const handleThemeChange = async (nextPref: ThemePreference) => {
    if (!overview) return;
    applyThemeToDocument(nextPref);
    setOverview({
      ...overview,
      user: { ...overview.user, themePreference: nextPref },
    });
    const res = await apiFetch('/api/settings/theme', {
      method: 'PATCH',
      body: JSON.stringify(nextPref),
    });
    await parseApiJson(res);
  };

  const openFileInStudio = (file: WorkspaceFile) => {
    setActiveStudioFileId(file.id);
    setActiveTab('studio');
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[#0D1117] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-[#F5C451] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-[#8B949E]">
            Loading CodeVault...
          </p>
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <>
        <OfflineIndicator />
        <OnboardingView
          initialEmail={switchPrefillEmail}
          googleNeedsOnboarding={googleOnboarding.needed}
          googleEmail={googleOnboarding.email}
          onAuthenticated={(nextOverview) => hydrateOverview(nextOverview)}
        />
      </>
    );
  }

  const activeStudioFile =
    overview.files.find((f) => f.id === activeStudioFileId) ??
    overview.files.find((f) => f.fileType === 'code' || f.fileType === 'web') ??
    overview.files[0] ??
    null;

  const attachment = overview.user.themePreference.customAttachment;
  const showNetworkBackdrop = attachment === 'network-mesh';

  const attachmentClass =
    attachment === 'dot-matrix'
      ? 'bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#2A313C_1px,transparent_1px)] [background-size:20px_20px]'
      : attachment === 'grid-lines'
        ? 'bg-[linear-gradient(to_right,rgba(139,148,158,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(139,148,158,0.08)_1px,transparent_1px)] [background-size:28px_28px]'
        : '';

  const subjectNameForFile = (file: WorkspaceFile) => {
    const found = overview.subjects.find((s) => s.id === file.subjectId);
    return found ? `${found.subjectCode} — ${found.subjectName}` : 'General Folder';
  };

  return (
    <div
      className={`relative min-h-screen flex ${
        showNetworkBackdrop
          ? 'bg-transparent'
          : 'bg-slate-50 dark:bg-[#0D1117] hc:bg-black'
      } text-slate-900 dark:text-[#E6EDF3] hc:text-white ${attachmentClass}`}
    >
      {showNetworkBackdrop && (
        <div
          className="fixed inset-0 -z-10 bg-[#041524] pointer-events-none"
          aria-hidden="true"
        >
          <img
            src="/assets/aistudio/images_613d2ee0.jpg"
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-[#0D1117]/65 hc:bg-black/90" />
        </div>
      )}
      <OfflineIndicator />

      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        subjectCount={overview.subjects.length}
        fileCount={overview.files.length}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          user={overview.user}
          activeTab={activeTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenNewFile={() => {
            setNewFileSubjectId(selectedSubjectId ?? overview.subjects[0]?.id ?? null);
            setShowNewFileModal(true);
          }}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigateSettings={() => setActiveTab('settings')}
          onSwitchAccountRequest={handleSwitchAccountRequest}
          onLogout={handleLogout}
          savedAccounts={savedAccounts}
        />

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardHome
              overview={overview}
              searchQuery={searchQuery}
              onNavigate={setActiveTab}
              onOpenAddFiles={() => setActiveTab('files')}
              onOpenNewFile={() => {
                setNewFileSubjectId(overview.subjects[0]?.id ?? null);
                setShowNewFileModal(true);
              }}
              onOpenFileInStudio={openFileInStudio}
              onSelectSubject={(id) => {
                setSelectedSubjectId(id);
                setActiveTab('subjects');
              }}
            />
          )}

          {activeTab === 'subjects' && (
            <SubjectsView
              subjects={overview.subjects}
              files={overview.files}
              activityLogs={overview.activityLogs}
              selectedSubjectId={selectedSubjectId}
              onSelectSubjectId={setSelectedSubjectId}
              searchQuery={searchQuery}
              onCreateSubject={() => setShowNewSubjectModal(true)}
              onOpenFileInStudio={openFileInStudio}
              onOpenFileActions={(file) => setPropertiesFile(file)}
              onCreateFileInSubject={(subId) => {
                setNewFileSubjectId(subId);
                setShowNewFileModal(true);
              }}
            />
          )}

          {activeTab === 'studio' && (
            <CodeStudioView
              files={overview.files}
              activeFile={activeStudioFile}
              onSelectFile={(f) => setActiveStudioFileId(f.id)}
              onFileSaved={refreshWorkspace}
              onCreateNewFile={() => {
                setNewFileSubjectId(overview.subjects[0]?.id ?? null);
                setShowNewFileModal(true);
              }}
            />
          )}

          {activeTab === 'files' && (
            <FileManagerView
              files={overview.files}
              subjects={overview.subjects}
              devices={overview.devices}
              searchQuery={searchQuery}
              onRefresh={refreshWorkspace}
              onOpenFileInStudio={openFileInStudio}
              onShowProperties={(f) => setPropertiesFile(f)}
              onRenameFile={(f) => setRenameFile(f)}
              onShareFile={(f) => setShareFile(f)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              user={overview.user}
              savedAccounts={savedAccounts}
              onThemeChange={handleThemeChange}
              onRefresh={refreshWorkspace}
              onAddNewAccount={() => handleSwitchAccountRequest('')}
              onSwitchAccount={(email) => handleSwitchAccountRequest(email)}
              onAccountDeleted={() => {
                setInMemoryAuthToken(null);
                setOverview(null);
                localStorage.removeItem(OFFLINE_CACHE_KEY);
              }}
            />
          )}
        </main>
      </div>

      {/* Workspace Modals */}
      {showNewFileModal && (
        <CreateFileModal
          subjects={overview.subjects}
          defaultSubjectId={newFileSubjectId}
          onClose={() => setShowNewFileModal(false)}
          onCreated={async (created) => {
            await refreshWorkspace();
            openFileInStudio(created);
          }}
        />
      )}

      {showNewSubjectModal && (
        <CreateSubjectModal
          onClose={() => setShowNewSubjectModal(false)}
          onCreated={refreshWorkspace}
        />
      )}

      {propertiesFile && (
        <FilePropertiesModal
          file={propertiesFile}
          subjectName={subjectNameForFile(propertiesFile)}
          onClose={() => setPropertiesFile(null)}
        />
      )}

      {renameFile && (
        <RenameFileModal
          file={renameFile}
          onClose={() => setRenameFile(null)}
          onRenamed={refreshWorkspace}
        />
      )}

      {shareFile && (
        <ShareFileModal
          file={shareFile}
          onClose={() => setShareFile(null)}
          onShared={refreshWorkspace}
        />
      )}
    </div>
  );
}
