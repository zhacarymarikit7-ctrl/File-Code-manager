import React, { useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Download,
  FileCode2,
  FolderKanban,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppDownloadModal } from '../hooks/usePWAInstall';
import { apiFetch, parseApiJson, setInMemoryAuthToken } from '../lib/api';
import { signInWithGoogle } from '../lib/firebase';
import { validateRegistrationInput } from '../lib/validation';
import type { WorkspaceOverview } from '../types/workspace';

interface OnboardingViewProps {
  initialEmail?: string;
  googleNeedsOnboarding?: boolean;
  googleEmail?: string;
  onAuthenticated: (overview: WorkspaceOverview) => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  initialEmail = '',
  googleNeedsOnboarding = false,
  googleEmail = '',
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>(
    initialEmail ? 'login' : 'register',
  );
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);

  // Registration & Academic Profile Fields
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [course, setCourse] = useState('BS Information Technology');
  const [year, setYear] = useState('2nd Year');
  const [section, setSection] = useState('BSIT-1d');
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  // 2FA challenge state on Login
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [previewCodeHint, setPreviewCodeHint] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const check = validateRegistrationInput({
      firstName,
      middleName,
      lastName,
      course,
      year,
      section,
      email,
      password,
      termsAccepted,
    });
    if (!check.valid) {
      setFieldErrors(check.errors);
      setFormError('Please fix the highlighted fields before creating your account.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          firstName,
          middleName,
          lastName,
          course,
          year,
          section,
          email,
          password,
          termsAccepted,
        }),
      });
      const data = await parseApiJson<{
        token: string;
        overview: WorkspaceOverview;
      }>(res);
      setInMemoryAuthToken(data.token);
      onAuthenticated(data.overview);
    } catch (err) {
      const e2 = err as Error & { fieldErrors?: Record<string, string> };
      if (e2.fieldErrors) setFieldErrors(e2.fieldErrors);
      setFormError(e2.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    if (!email.trim() || !password) {
      setFormError('Enter your registered email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          twoFactorCode: requiresTwoFactor ? twoFactorCode : undefined,
        }),
      });
      const data = await parseApiJson<{
        requiresTwoFactor?: boolean;
        previewCodeHint?: string;
        token?: string;
        overview?: WorkspaceOverview;
      }>(res);

      if (data.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        setPreviewCodeHint(data.previewCodeHint ?? null);
        return;
      }

      if (data.token && data.overview) {
        setInMemoryAuthToken(data.token);
        onAuthenticated(data.overview);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      setInMemoryAuthToken(null);
      await signInWithGoogle();
      const res = await apiFetch('/api/auth/google-sync', { method: 'POST' });
      const data = await parseApiJson<{
        needsOnboarding: boolean;
        overview?: WorkspaceOverview;
      }>(res);
      if (!data.needsOnboarding && data.overview) {
        onAuthenticated(data.overview);
      } else {
        window.location.reload();
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be completed.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteGoogleOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!firstName.trim() || !lastName.trim() || !course.trim() || !year.trim() || !section.trim()) {
      setFormError('Please fill in your full academic details.');
      return;
    }
    if (!termsAccepted) {
      setFormError('You must accept the Terms and Academic Data Policy.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/complete-onboarding', {
        method: 'POST',
        body: JSON.stringify({
          firstName,
          middleName,
          lastName,
          course,
          year,
          section,
          termsAccepted,
        }),
      });
      const data = await parseApiJson<{ overview: WorkspaceOverview }>(res);
      onAuthenticated(data.overview);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoStart = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/demo', { method: 'POST' });
      const data = await parseApiJson<{
        token: string;
        overview: WorkspaceOverview;
      }>(res);
      setInMemoryAuthToken(data.token);
      onAuthenticated(data.overview);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'h-10 w-full rounded-xl border border-slate-200 dark:border-[#2A313C] bg-slate-50 dark:bg-[#0D1117] px-3 text-sm text-slate-900 dark:text-[#E6EDF3] placeholder:text-slate-400 dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#F5C451] transition-colors';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0D1117] text-slate-900 dark:text-[#E6EDF3] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Academic Overview Column */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 sm:p-7">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5C451] text-[#0D1117] font-mono text-sm font-bold shrink-0">
                CV
              </div>
              <div>
                <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#E6EDF3] block leading-tight">
                  CodeVault
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-[#8B949E]">
                  File Code Manager
                </span>
              </div>
            </div>

            <h1 className="mt-7 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#E6EDF3] text-balance">
              Organize subjects, write code, and sync coursework across devices.
            </h1>
            <p className="mt-3 text-sm text-slate-600 dark:text-[#8B949E] leading-relaxed">
              Built for Information Technology and Computer Science students managing lab activities, web prototypes, documentation, and local folders.
            </p>

            <div className="mt-7 space-y-4">
              <div className="flex items-start gap-3">
                <FolderKanban className="w-5 h-5 text-[#F5C451] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                    Subject-Structured Coursework
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8B949E] mt-0.5">
                    Filter lab codes, live HTML/CSS/JS builds, PDFs, DOCX sheets, and PNG diagrams by subject.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FileCode2 className="w-5 h-5 text-[#F5C451] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                    Split-Screen Editor & AI Code Analyzer
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8B949E] mt-0.5">
                    Generate starter templates, debug syntax errors, and inspect algorithm complexity step-by-step.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#F5C451] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                    Encrypted Cross-Device Bridge
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8B949E] mt-0.5">
                    Import from Android, Windows, or macOS with explicit permission controls and AES-256 storage.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 pt-5 border-t border-slate-100 dark:border-[#2A313C] space-y-2.5">
            <button
              type="button"
              onClick={handleDemoStart}
              disabled={submitting}
              className="cv-lift flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C451] px-4 py-2.5 text-xs font-semibold text-[#0D1117] hover:brightness-105 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Explore Zhacary Marikit Demo</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDownloadModal(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-transparent px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[#F5C451]" aria-hidden="true" />
              <span>Download App & Install Link</span>
            </button>
          </div>
        </div>

        {/* Right Registration / Login / Onboarding Form */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 sm:p-7">
          {googleNeedsOnboarding ? (
            <form onSubmit={handleCompleteGoogleOnboarding} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-[#E6EDF3]">
                  Complete Academic Profile
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-[#8B949E]">
                  Signed in as {googleEmail}. Enter your student details to initialize your subject folders.
                </p>
              </div>

              {formError && (
                <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="g-first" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                    First Name
                  </label>
                  <input
                    id="g-first"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="g-middle" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                    Middle Name
                  </label>
                  <input
                    id="g-middle"
                    type="text"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="g-last" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                    Last Name
                  </label>
                  <input
                    id="g-last"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="g-course" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                    Course
                  </label>
                  <input
                    id="g-course"
                    type="text"
                    required
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="g-year" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                    Year
                  </label>
                  <select
                    id="g-year"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className={inputClass}
                  >
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="g-section" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                    Section
                  </label>
                  <input
                    id="g-section"
                    type="text"
                    required
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-2">
                <input
                  id="g-terms"
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[#2A313C] accent-[#F5C451]"
                />
                <label htmlFor="g-terms" className="text-xs text-slate-600 dark:text-[#8B949E]">
                  I accept the{' '}
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(true)}
                    className="font-semibold text-[#9a6b00] dark:text-[#F5C451] underline"
                  >
                    Terms and Academic Data Policy
                  </button>{' '}
                  for encrypted file storage and AI code analysis.
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#F5C451] py-2.5 text-sm font-semibold text-[#0D1117] hover:brightness-105 transition-all"
              >
                {submitting ? 'Setting up Workspace...' : 'Enter Student Workspace'}
              </button>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2A313C] pb-4">
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0D1117] p-1 border border-slate-200 dark:border-[#2A313C]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setFormError(null);
                      setFieldErrors({});
                    }}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      mode === 'register'
                        ? 'bg-[#F5C451]/15 text-[#9a6b00] dark:text-[#F5C451]'
                        : 'text-slate-600 dark:text-[#8B949E] hover:text-slate-900 dark:hover:text-[#E6EDF3]'
                    }`}
                  >
                    Student Registration
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setFormError(null);
                      setFieldErrors({});
                    }}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      mode === 'login'
                        ? 'bg-[#F5C451]/15 text-[#9a6b00] dark:text-[#F5C451]'
                        : 'text-slate-600 dark:text-[#8B949E] hover:text-slate-900 dark:hover:text-[#E6EDF3]'
                    }`}
                  >
                    Sign In
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2A313C] bg-transparent px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#E6EDF3] hover:border-[#F5C451]/60 transition-colors whitespace-nowrap"
                >
                  Continue with Google
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-500 dark:text-rose-300"
                >
                  {formError}
                </div>
              )}

              {mode === 'register' ? (
                <form onSubmit={handleRegisterSubmit} noValidate className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="reg-first" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                        First Name
                      </label>
                      <input
                        id="reg-first"
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Zhacary"
                        className={inputClass}
                      />
                      {fieldErrors.firstName && (
                        <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.firstName}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="reg-middle" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                        Middle Name
                      </label>
                      <input
                        id="reg-middle"
                        type="text"
                        value={middleName}
                        onChange={(e) => setMiddleName(e.target.value)}
                        placeholder="Optional"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-last" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                        Last Name
                      </label>
                      <input
                        id="reg-last"
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Marikit"
                        className={inputClass}
                      />
                      {fieldErrors.lastName && (
                        <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.lastName}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-course" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                        Course
                      </label>
                      <select
                        id="reg-course"
                        value={course}
                        onChange={(e) => setCourse(e.target.value)}
                        className={inputClass}
                      >
                        <option value="BS Information Technology">BS Information Technology</option>
                        <option value="BS Computer Science">BS Computer Science</option>
                        <option value="BS Information Systems">BS Information Systems</option>
                        <option value="BS Computer Engineering">BS Computer Engineering</option>
                      </select>
                      {fieldErrors.course && (
                        <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.course}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="reg-year" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                        Year
                      </label>
                      <select
                        id="reg-year"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                        className={inputClass}
                      >
                        <option value="1st Year">1st Year</option>
                        <option value="2nd Year">2nd Year</option>
                        <option value="3rd Year">3rd Year</option>
                        <option value="4th Year">4th Year</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="reg-section" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                        Section
                      </label>
                      <input
                        id="reg-section"
                        type="text"
                        value={section}
                        onChange={(e) => setSection(e.target.value)}
                        placeholder="BSIT-1d"
                        className={inputClass}
                      />
                      {fieldErrors.section && (
                        <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.section}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                        Student Email
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="zhacary@bsit.university.edu"
                        className={inputClass}
                      />
                      {fieldErrors.email && (
                        <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.email}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                        Password (min 8 chars)
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a secure password"
                        className={inputClass}
                      />
                      {fieldErrors.password && (
                        <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.password}</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-1">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        id="reg-terms"
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#2A313C] accent-[#F5C451]"
                      />
                      <span className="text-xs text-slate-600 dark:text-[#8B949E]">
                        I agree to the{' '}
                        <button
                          type="button"
                          onClick={() => setShowTermsModal(true)}
                          className="font-semibold text-[#9a6b00] dark:text-[#F5C451] underline"
                        >
                          Terms and Policy
                        </button>{' '}
                        governing academic file privacy, encryption, and device synchronization.
                      </span>
                    </label>
                    {fieldErrors.termsAccepted && (
                      <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.termsAccepted}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C451] py-2.5 text-sm font-semibold text-[#0D1117] hover:brightness-105 transition-all"
                  >
                    <span>
                      {submitting ? 'Creating Student Account...' : 'Create Account & Enter Workspace'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} noValidate className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                      Email Address
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="zhacary.marikit@bsit.university.edu"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 dark:text-[#8B949E] mb-1">
                      Password
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={inputClass}
                    />
                  </div>

                  {requiresTwoFactor && (
                    <div className="rounded-xl border border-[#F5C451]/40 bg-[#F5C451]/10 p-3.5 space-y-2">
                      <label htmlFor="login-2fa" className="block text-xs font-semibold text-[#9a6b00] dark:text-[#F5C451]">
                        Two-Factor Authentication Code (6 digits)
                      </label>
                      <input
                        id="login-2fa"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={twoFactorCode}
                        onChange={(e) => setTwoFactorCode(e.target.value)}
                        placeholder="000000"
                        className="w-full rounded-xl border border-[#2A313C] bg-[#0D1117] px-3 py-2 font-mono text-sm tracking-widest text-[#E6EDF3]"
                      />
                      {previewCodeHint && (
                        <p className="text-[11px] text-[#9a6b00] dark:text-[#F5C451] font-mono">
                          Authenticator preview code: {previewCodeHint}
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C451] py-2.5 text-sm font-semibold text-[#0D1117] hover:brightness-105 transition-all"
                  >
                    <span>{submitting ? 'Signing In...' : 'Sign In to Workspace'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Terms and Policy Modal */}
      {showTermsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-[#2A313C] bg-white dark:bg-[#161B22] p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-[#F5C451]">
              <CheckSquare className="w-5 h-5" aria-hidden="true" />
              <h3 id="terms-title" className="font-display text-lg font-bold text-slate-900 dark:text-[#E6EDF3]">
                Terms and Academic Data Policy
              </h3>
            </div>
            <div className="mt-4 space-y-3 text-xs text-slate-600 dark:text-[#8B949E] leading-relaxed max-h-72 overflow-y-auto pr-1">
              <p>
                <strong className="text-slate-900 dark:text-[#E6EDF3]">1. Student Ownership & Encryption:</strong> All source code, documents, and images uploaded to CodeVault remain your academic property and are encrypted at rest with AES-256-GCM.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-[#E6EDF3]">2. Device Bridge Permissions:</strong> Local file bridges (Android File Manager, Windows File Explorer, macOS Finder) only access folders you explicitly select after granting Data File and Network Compliance consent.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-[#E6EDF3]">3. AI Code Assistant Usage:</strong> Snippets submitted to the AI Code Analyzer are processed solely to generate explanations, debugging guidance, and optimization suggestions for your coursework.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-[#E6EDF3]">4. Account Controls:</strong> You may export, rename, share, or permanently delete your files and account at any time from Settings.
              </p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setTermsAccepted(true);
                  setShowTermsModal(false);
                }}
                className="rounded-xl bg-[#F5C451] px-4 py-2 text-xs font-semibold text-[#0D1117] hover:brightness-105"
              >
                Accept & Close
              </button>
            </div>
          </div>
        </div>
      )}
      {showDownloadModal && (
        <AppDownloadModal onClose={() => setShowDownloadModal(false)} />
      )}
    </div>
  );
};
