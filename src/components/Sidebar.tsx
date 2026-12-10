import React from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Code2,
  FolderSync,
  Home,
  Settings,
  X,
} from 'lucide-react';
import type { ActiveTab } from '../types/workspace';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  subjectCount: number;
  fileCount: number;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Homepage', icon: Home },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'studio', label: 'AI Code Studio', icon: Code2 },
  { id: 'files', label: 'File Manager', icon: FolderSync },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  subjectCount,
  fileCount,
}) => {
  const handleSelect = (tab: ActiveTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-[#2A313C] hc:border-white px-4">
        {!collapsed && (
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-[#E6EDF3] hc:text-white truncate">
            CodeVault
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-[#8B949E] hover:bg-slate-100 dark:hover:bg-[#1C2128] hover:text-slate-900 dark:hover:text-[#E6EDF3] hc:text-white transition-colors duration-200"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-[#8B949E] hover:bg-slate-100 dark:hover:bg-[#1C2128]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="mt-4 flex-1 space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const countText =
            item.id === 'subjects'
              ? subjectCount
              : item.id === 'files'
                ? fileCount
                : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed ? item.label : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 whitespace-nowrap ${
                isActive
                  ? 'bg-[#F5C451]/15 text-[#9a6b00] dark:text-[#F5C451]'
                  : 'text-slate-600 dark:text-[#8B949E] hc:text-white hover:bg-slate-100 dark:hover:bg-[#1C2128] hover:text-slate-900 dark:hover:text-[#E6EDF3]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-[#9a6b00] dark:text-[#F5C451]'
                      : 'text-slate-500 dark:text-[#8B949E] group-hover:text-slate-900 dark:group-hover:text-[#E6EDF3]'
                  }`}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && countText !== null && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive
                      ? 'text-[#9a6b00] dark:text-[#F5C451]'
                      : 'text-slate-500 dark:text-[#8B949E] hc:text-[#F5C451]'
                  }`}
                >
                  {countText}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar (220px expanded) */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black transition-[width] duration-200 ${
          collapsed ? 'w-16' : 'w-[220px]'
        }`}
      >
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-[220px] flex-col border-r border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
