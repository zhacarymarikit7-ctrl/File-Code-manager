import React, { useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Lock,
  Monitor,
  Moon,
  Shield,
  Sun,
  Trash2,
  UserPlus,
  Wifi,
} from 'lucide-react';
import { AppDownloadModal } from '../hooks/usePWAInstall';
import { apiFetch, parseApiJson } from '../lib/api';
import type {
  SavedAccountMeta,
  ThemeMode,
  ThemePreference,
  UserProfile,
} from '../types/workspace';

interface SettingsViewProps {
  user: UserProfile;
  savedAccounts: SavedAccountMeta[];
  onThemeChange: (next: ThemePreference) => Promise<void>;
  onRefresh: () => Promise<void>;
  onAddNewAccount: () => void;
  onSwitchAccount: (email: string) => void;
  onAccountDeleted: () => void;
}

const ACCENT_PRESETS = [
  { label: 'Warm Gold', value: '#F5C451' },
  { label: 'Teal Lab', value: '#0d9488' },
  { label: 'Emerald Dev', value: '#10b981' },
  { label: 'Amber Focus', value: '#d97706' },
  { label: 'Crimson', value: '#dc2626' },
  { label: 'Graphite', value: '#475569' },
];

const ATTACHMENT_PRESETS = [
  { label: 'Minimal Charcoal Canvas', value: 'minimal' },
  { label: 'Subtle Dot Matrix', value: 'dot-matrix' },
  { label: 'Academic Grid Lines', value: 'grid-lines' },
  { label: 'Network Mesh (Custom)', value: 'network-mesh' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  savedAccounts,
  onThemeChange,
  onRefresh,
  onAddNewAccount,
  onSwitchAccount,
  onAccountDeleted,
}) => {
  const theme = user.themePreference;

  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [twoFaPreview, setTwoFaPreview] = useState<string | null>(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteSecretInput, setDeleteSecretInput] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);

  const isLocalPasswordAccount = user.uid.startsWith('local_');

  const updateTheme = (patch: Partial<ThemePreference>) => {
    void onThemeChange({ ...theme, ...patch });
  };

  const handleToggle2FA = async () => {
    setTwoFaBusy(true);
    try {
      const res = await apiFetch('/api/settings/2fa/toggle', {
        method: 'POST',
        body: JSON.stringify({ enable: !user.twoFactorEnabled }),
      });
      const data = await parseApiJson<{
        twoFactorEnabled: boolean;
        currentCodePreview?: string;
      }>(res);
      setTwoFaPreview(data.currentCodePreview ?? null);
      await onRefresh();
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await apiFetch('/api/settings/account', {
        method: 'DELETE',
        body: JSON.stringify(
          isLocalPasswordAccount
            ? { password: deleteSecretInput }
            : { confirmEmail: deleteSecretInput },
        ),
      });
      await parseApiJson(res);
      onAccountDeleted();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete account.',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* Left Column: Theme Engine + Security & Offline PWA Status */}
      <div className="xl:col-span-7 flex flex-col gap-5">
        <section className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5 flex-1 flex flex-col justify-between space-y-6">
          <div className="space-y-6">
            <div className="pb-4 border-b border-slate-100 dark:border-[#2A313C]">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                Appearance & Theme Engine
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#8B949E]">
                Customize Dark Mode, Light Mode, High-Contrast Mode, accent color, font scale, and workspace canvas backdrops.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
              {(
                [
                  { mode: 'light', label: 'Light Mode', icon: Sun },
                  { mode: 'dark', label: 'Dark Mode', icon: Moon },
                  { mode: 'high-contrast', label: 'High-Contrast', icon: Monitor },
                ] as Array<{ mode: ThemeMode; label: string; icon: React.FC<{ className?: string }> }>
              ).map((item) => {
                const Icon = item.icon;
                const active = theme.mode === item.mode;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => updateTheme({ mode: item.mode })}
                    className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-colors duration-200 ${
                      active
                        ? 'border-[#F5C451] bg-[#F5C451]/12'
                        : 'border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] hover:border-[#F5C451]/50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-900 dark:text-[#E6EDF3]">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F5C451]' : ''}`} aria-hidden="true" />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </span>
                    {active && <Check className="w-4 h-4 text-[#F5C451] shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {/* Accent Color & Font Size */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-[#2A313C]">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] mb-3">
                  Custom Accent Color
                </p>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_PRESETS.map((preset) => {
                    const selected =
                      theme.accent.toLowerCase() === preset.value.toLowerCase();
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => updateTheme({ accent: preset.value })}
                        aria-label={`Select accent color ${preset.label}`}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-[#F5C451] bg-[#F5C451]/12'
                            : 'border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: preset.value }}
                          aria-hidden="true"
                        />
                        <span className="text-slate-700 dark:text-[#E6EDF3] whitespace-nowrap">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label
                    htmlFor="settings-font-size"
                    className="text-xs font-semibold text-slate-700 dark:text-[#E6EDF3]"
                  >
                    Adjustable Font Size
                  </label>
                  <span className="text-xs font-mono font-semibold text-[#9a6b00] dark:text-[#F5C451] tabular-nums">
                    {theme.fontSize}px
                  </span>
                </div>
                <input
                  id="settings-font-size"
                  type="range"
                  min={13}
                  max={18}
                  step={1}
                  value={theme.fontSize}
                  onChange={(e) => updateTheme({ fontSize: Number(e.target.value) })}
                  className="w-full accent-[#F5C451]"
                />
              </div>
            </div>
          </div>

          {/* Custom UI Attachments */}
          <div className="pt-4 border-t border-slate-100 dark:border-[#2A313C]">
            <p className="text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] mb-3">
              Custom UI Attachment Backdrop
            </p>
            <div className="flex flex-wrap gap-2">
              {ATTACHMENT_PRESETS.map((att) => {
                const isSelected =
                  theme.customAttachment === att.value ||
                  (!theme.customAttachment && att.value === 'minimal');
                return (
                  <button
                    key={String(att.value)}
                    type="button"
                    onClick={() => updateTheme({ customAttachment: att.value })}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'border-[#F5C451] bg-[#F5C451]/15 text-[#9a6b00] dark:text-[#F5C451]'
                        : 'border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] text-slate-700 dark:text-[#8B949E]'
                    }`}
                  >
                    {att.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Encryption & Offline PWA Status (Relocated from Sidebar footer) */}
        <section className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2A313C]">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
              Vault Encryption & Offline PWA Status
            </h2>
            <span className="font-mono text-[11px] font-semibold text-[#9a6b00] dark:text-[#F5C451]">
              Active
            </span>
          </div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] p-3.5 flex items-start gap-3">
              <Lock className="w-4 h-4 text-[#F5C451] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-[#E6EDF3]">
                  AES-256-GCM Storage
                </p>
                <p className="mt-0.5 text-slate-500 dark:text-[#8B949E]">
                  All uploaded scripts, documents, and lab builds are encrypted at rest.
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] p-3.5 flex items-start gap-3">
              <Wifi className="w-4 h-4 text-[#F5C451] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-[#E6EDF3]">
                  Offline PWA Cache Ready
                </p>
                <p className="mt-0.5 text-slate-500 dark:text-[#8B949E]">
                  Installable workspace manifest and local metadata cache enabled.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: Two-Factor Auth + App Download + Account Management */}
      <div className="xl:col-span-5 flex flex-col gap-5">
        {/* Two-Factor Authentication & Security */}
        <section className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-[#F5C451] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                  Two-Factor Authentication (2FA)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8B949E]">
                  Require a 6-digit verification code when signing in with email and password.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggle2FA}
              disabled={twoFaBusy}
              className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                user.twoFactorEnabled
                  ? 'border border-slate-200 dark:border-[#2A313C] text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60'
                  : 'hover:brightness-105'
              }`}
              style={
                !user.twoFactorEnabled
                  ? {
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-ink)',
                    }
                  : undefined
              }
            >
              {twoFaBusy
                ? 'Updating...'
                : user.twoFactorEnabled
                  ? 'Disable 2FA'
                  : 'Enable 2FA'}
            </button>
          </div>

          {twoFaPreview && user.twoFactorEnabled && (
            <div className="mt-4 rounded-xl border border-[#F5C451]/40 bg-[#F5C451]/10 p-3.5 text-xs text-slate-900 dark:text-[#F5C451]">
              2FA Enabled. Current 6-digit verification code:{' '}
              <strong className="font-mono tracking-widest">{twoFaPreview}</strong>
            </div>
          )}
        </section>

        {/* Legitimate App Download & Offline PWA */}
        <section className="rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Download className="w-5 h-5 text-[#F5C451] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                  Download & Install App
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8B949E]">
                  Install CodeVault as a standalone desktop or mobile app using the official HTTPS manifest.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowDownloadModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold hover:brightness-105 transition-all whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }}
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Get App Link
              </button>
            </div>
          </div>
        </section>

        {/* Multi-Account Switcher & Delete Account */}
        <section className="flex-1 rounded-xl border border-slate-200 dark:border-[#2A313C] hc:border-white bg-white dark:bg-[#161B22] hc:bg-black p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#2A313C]">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                  Account Management & Switcher
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8B949E] truncate">
                  {user.firstName} {user.lastName} · {user.course} · {user.section}
                </p>
              </div>

              <button
                type="button"
                onClick={onAddNewAccount}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2A313C] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#F5C451]" aria-hidden="true" />
                Add New Account
              </button>
            </div>

            {savedAccounts.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-[#2A313C]">
                {savedAccounts.map((acc) => {
                  const isCurrent = acc.email === user.email;
                  return (
                    <div
                      key={acc.email}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-[#E6EDF3] truncate">
                          {acc.fullName}
                        </p>
                        <p className="text-slate-500 dark:text-[#8B949E] truncate">
                          {acc.email} · {acc.yearSection}
                        </p>
                      </div>
                      {isCurrent ? (
                        <span className="font-mono font-semibold text-[#9a6b00] dark:text-[#F5C451] shrink-0">
                          Current
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSwitchAccount(acc.email)}
                          className="rounded-xl border border-slate-200 dark:border-[#2A313C] px-3 py-1 font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 shrink-0"
                        >
                          Switch
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 dark:border-[#2A313C] pt-5">
            {!showDeleteConfirm ? (
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-rose-500">
                    Delete Account
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8B949E]">
                    Permanently remove your student account, subject folders, and encrypted files.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 px-3.5 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Delete Account
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleDeleteAccount}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-3"
              >
                <p className="text-xs font-semibold text-rose-400">
                  {isLocalPasswordAccount
                    ? 'Confirm your account password to permanently delete this student account:'
                    : `Type your email (${user.email}) to confirm permanent deletion:`}
                </p>

                {deleteError && (
                  <p role="alert" className="text-xs text-rose-400 font-medium">
                    {deleteError}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type={isLocalPasswordAccount ? 'password' : 'email'}
                    required
                    value={deleteSecretInput}
                    onChange={(e) => setDeleteSecretInput(e.target.value)}
                    placeholder={
                      isLocalPasswordAccount ? 'Enter your password' : user.email
                    }
                    aria-label="Confirmation to delete account"
                    className="flex-1 rounded-xl border border-rose-500/30 bg-[#0D1117] px-3 py-2 text-xs text-[#E6EDF3]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteConfirm(false);
                      setDeleteSecretInput('');
                      setDeleteError(null);
                    }}
                    className="rounded-xl border border-[#2A313C] bg-[#161B22] px-3.5 py-2 text-xs font-semibold text-[#E6EDF3]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={deleting}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
      {showDownloadModal && (
        <AppDownloadModal onClose={() => setShowDownloadModal(false)} />
      )}
    </div>
  );
};
