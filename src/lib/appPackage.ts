import fs from 'node:fs';
import path from 'node:path';
import { buildStoredZip } from './docxBuilder';

const ALLOWED_ROOT_FILES = [
  '.env.example',
  'DEPLOYMENT.md',
  'index.html',
  'package.json',
  'server.ts',
  'tsconfig.json',
  'vite.config.ts',
];

const ALLOWED_DIRS = ['src', 'public', 'database'];
const IGNORED_NAMES = new Set([
  'node_modules',
  '.git',
  '.playwright-cli',
  'dist',
  '.env',
  '.env.local',
  'firebase-applet-config.json',
]);

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildAppLauncherHtml(appUrl: string): string {
  const safeUrl = escapeHtmlAttr(appUrl.trim() || '/');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>File Code Manager — App Launcher</title>
    <style>
      :root { color-scheme: dark; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
        color: #f8fafc;
        background: radial-gradient(circle at 20% 20%, #0b3a53 0%, #041524 60%, #020b14 100%);
      }
      .card {
        width: 100%;
        max-width: 520px;
        border-radius: 20px;
        border: 1px solid rgba(56, 189, 248, 0.25);
        background: rgba(15, 23, 42, 0.88);
        backdrop-filter: blur(16px);
        padding: 32px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
      }
      h1 { margin: 0 0 8px; font-size: 22px; }
      p { margin: 0 0 18px; color: #cbd5e1; font-size: 14px; line-height: 1.6; }
      .url {
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.25);
        background: rgba(2, 6, 23, 0.7);
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 12px;
        color: #7dd3fc;
        word-break: break-all;
        margin-bottom: 18px;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        padding: 12px 18px;
        border-radius: 12px;
        background: #2563eb;
        color: #ffffff;
        font-weight: 600;
        font-size: 14px;
        text-decoration: none;
      }
      .btn:hover { background: #1d4ed8; }
      .steps {
        margin-top: 20px;
        padding-top: 16px;
        border-top: 1px solid rgba(148, 163, 184, 0.2);
        font-size: 12px;
        color: #94a3b8;
        line-height: 1.6;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <h1>File Code Manager</h1>
      <p>
        Official App Launcher for Student Academic &amp; Code Workspace. Click below to open the web application directly or install it as a desktop/mobile app.
      </p>
      <div class="url">${safeUrl}</div>
      <a class="btn" href="${safeUrl}">Launch File Code Manager</a>
      <div class="steps">
        <strong>Install to Home Screen / Desktop:</strong><br />
        1. Click <em>Launch File Code Manager</em> in Chrome, Edge, or Safari.<br />
        2. On Windows/macOS Chrome or Edge, click the Install icon in the address bar.<br />
        3. On Android/iOS, tap Share or Browser Menu &rarr; Add to Home Screen.
      </div>
    </main>
  </body>
</html>
`;
}

function collectSafeDirectoryFiles(
  baseDir: string,
  relDir: string,
  entries: Array<{ name: string; data: Buffer }>,
) {
  const absDir = path.join(baseDir, relDir);
  if (!fs.existsSync(absDir)) return;

  const items = fs.readdirSync(absDir, { withFileTypes: true });
  for (const item of items) {
    if (IGNORED_NAMES.has(item.name) || item.name.endsWith('.test.ts')) {
      continue;
    }
    const relPath = `${relDir}/${item.name}`;
    const absPath = path.join(baseDir, relPath);
    if (item.isDirectory()) {
      collectSafeDirectoryFiles(baseDir, relPath, entries);
    } else if (item.isFile()) {
      entries.push({
        name: `File-Code-Manager/${relPath}`,
        data: fs.readFileSync(absPath),
      });
    }
  }
}

export function buildAppPackageZip(rootDir: string, appUrl: string): Buffer {
  const entries: Array<{ name: string; data: Buffer }> = [
    {
      name: 'File-Code-Manager/Launch-File-Code-Manager.html',
      data: Buffer.from(buildAppLauncherHtml(appUrl), 'utf8'),
    },
    {
      name: 'File-Code-Manager/README-INSTALL.txt',
      data: Buffer.from(
        [
          'FILE CODE MANAGER — OFFICIAL APP PACKAGE',
          '========================================',
          '',
          `Hosted App URL: ${appUrl}`,
          '',
          'Option 1 — Instant Web / Desktop PWA Launch:',
          '  1. Double-click Launch-File-Code-Manager.html.',
          '  2. Click "Launch File Code Manager" to open in Chrome, Edge, or Safari.',
          '  3. Use the browser Install App / Add to Home Screen option for offline standalone use.',
          '',
          'Option 2 — Run Locally from Source:',
          '  1. Install Node.js 20+ and PostgreSQL (see database/schema.sql & DEPLOYMENT.md).',
          '  2. Copy .env.example to .env and configure DATABASE_URL + GEMINI_API_KEY.',
          '  3. Run: npm install && npm run dev',
          '  4. Open http://localhost:3000',
          '',
        ].join('\n'),
        'utf8',
      ),
    },
  ];

  for (const fileName of ALLOWED_ROOT_FILES) {
    const abs = path.join(rootDir, fileName);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      entries.push({
        name: `File-Code-Manager/${fileName}`,
        data: fs.readFileSync(abs),
      });
    }
  }

  for (const dirName of ALLOWED_DIRS) {
    collectSafeDirectoryFiles(rootDir, dirName, entries);
  }

  return buildStoredZip(entries);
}
