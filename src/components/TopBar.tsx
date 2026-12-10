import React, { useState } from 'react';
import {
  ChevronDown,
  LogOut,
  Menu,
  Plus,
  Search,
  UserPlus,
} from 'lucide-react';
import { PWAInstallButton } from '../hooks/usePWAInstall';
import type {
  ActiveTab,
  SavedAccountMeta,
  UserProfile,
} from '../types/workspace';

interface TopBarProps {
  user: UserProfile;
  activeTab: ActiveTab;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenNewFile: () => void;
  onOpenMobileMenu: () => void;
  onNavigateSettings: () => void;
  onSwitchAccountRequest: (email?: string) => void;
  onLogout: () => void;
  savedAccounts: SavedAccountMeta[];
}

const TAB_TITLES: Record<ActiveTab, string> = {
  dashboard: 'Homepage',
  subjects: 'Subjects',
  studio: 'AI Code Studio',
  files: 'File Manager',
  settings: 'Settings',
};

export const TopBar: React.FC<TopBarProps> = ({
  user,
  activeTab,
  searchQuery,
  onSearchChange,
  onOpenNewFile,
  onOpenMobileMenu,
  onNavigateSettings,
  onSwitchAccountRequest,
  onLogout,
  savedAccounts,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-[#2A313C] hc:border-white bg-white/95 dark:bg-[#161B22]/95 hc:bg-black glass-panel">
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-4 px-6">
        <div className="flex flex-1 items-center gap-5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#2A313C] text-slate-700 dark:text-[#E6EDF3]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="font-display text-base font-semibold text-slate-900 dark:text-[#E6EDF3] hc:text-white whitespace-nowrap shrink-0">
            {TAB_TITLES[activeTab]}
          </h1>

          {/* Wide Search Input */}
          <div className="hidden md:flex flex-1 max-w-lg items-center">
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-[#8B949E]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search files, subjects, or extensions..."
                aria-label="Global workspace search"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-slate-50 dark:bg-[#0D1117] hc:bg-black py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-[#E6EDF3] hc:text-white placeholder:text-slate-400 dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#F5C451] transition-colors duration-200"
              />
            </div>
          </div>
        </div>

        {/* Right Action Group (12px spacing) */}
        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenNewFile}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5C451] px-3.5 py-2 text-xs font-semibold text-[#0D1117] hover:brightness-105 transition-all duration-200 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New File</span>
          </button>

          {/* User Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label={`Open profile menu for ${fullName}`}
              className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#0D1117] hc:bg-black px-2.5 py-1.5 hover:border-[#F5C451]/60 transition-colors duration-200"
            >
              <img
                src="/src/assets/images/avatar_student_profile_1796879073958.jpg"
                alt={fullName}
                referrerPolicy="no-referrer"
                className="h-6 w-6 rounded-md object-cover bg-slate-700"
              />
              <span className="hidden sm:inline max-w-[140px] truncate text-xs font-medium text-slate-800 dark:text-[#E6EDF3] hc:text-white">
                {fullName}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-[#8B949E]" aria-hidden="true" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-2 shadow-xl">
                  <div className="border-b border-slate-100 dark:border-[#2A313C] px-3 py-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3] truncate">
                      {fullName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8B949E] truncate">
                      {user.course} · {user.year} · {user.section}
                    </p>
                  </div>

                  {savedAccounts.length > 1 && (
                    <div className="border-b border-slate-100 dark:border-[#2A313C] py-1.5">
                      <p className="px-3 py-1 text-[11px] font-medium text-slate-400 dark:text-[#8B949E]">
                        Switch Account
                      </p>
                      {savedAccounts
                        .filter((a) => a.email !== user.email)
                        .map((acc) => (
                          <button
                            key={acc.email}
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onSwitchAccountRequest(acc.email);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs text-slate-700 dark:text-[#E6EDF3] hover:bg-slate-100 dark:hover:bg-[#1C2128]"
                          >
                            <span className="truncate font-medium">{acc.fullName}</span>
                            <span className="text-slate-400 dark:text-[#8B949E] ml-2 shrink-0">{acc.yearSection}</span>
                          </button>
                        ))}
                    </div>
                  )}

                  <div className="pt-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSwitchAccountRequest();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#E6EDF3] hover:bg-slate-100 dark:hover:bg-[#1C2128]"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                      Add New Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigateSettings();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#E6EDF3] hover:bg-slate-100 dark:hover:bg-[#1C2128]"
                    >
                      Account & Theme Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onLogout();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-500 hover:bg-rose-500/10"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      Sign Out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
