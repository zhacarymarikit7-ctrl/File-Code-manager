import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import mammoth from 'mammoth';
import { createServer as createViteServer } from 'vite';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  activityLogs,
  DEFAULT_THEME_PREFERENCE,
  deviceConnections,
  subjects,
  users,
} from './src/db/schema.ts';
import {
  createEncryptedFileForUser,
  createLocalStudentUser,
  deleteFileForUser,
  findUserByEmail,
  findUserByUid,
  getDecryptedFileForUser,
  getWorkspaceOverview,
  logActivity,
  markFileShared,
  seedStarterWorkspaceIfEmpty,
  updateEncryptedFileForUser,
  updateThemePreferenceForUser,
  upsertGoogleUser,
} from './src/db/queries.ts';
import {
  clearSessionCookie,
  rateLimit,
  requireAuth,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  signStudentJwt,
  verifyStudentJwt,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  computeTwoFactorCode,
  generateTwoFactorSecret,
  verifyTwoFactorCode,
} from './src/lib/crypto.ts';
import {
  sanitizeFileName,
  scanUploadSafety,
  validateRegistrationInput,
} from './src/lib/validation.ts';
import { analyzeStudentCode, type AiCodeAction } from './src/lib/gemini.ts';
import {
  buildAppLauncherHtml,
  buildAppPackageZip,
} from './src/lib/appPackage.ts';

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.set('trust proxy', 1);
app.use(cookieParser());
app.use(express.json({ limit: '15mb' }));

// Basic security headers (avoid X-Frame-Options so AI Studio iframe preview works)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const authLimiter = rateLimit(30, 60 * 1000);
const aiLimiter = rateLimit(25, 60 * 1000);

// Resolve authenticated DB user from AuthRequest
async function resolveDbUser(req: AuthRequest) {
  if (!req.authUser) return null;
  if (req.authUser.authMethod === 'firebase') {
    return upsertGoogleUser(req.authUser.uid, req.authUser.email);
  }
  return findUserByUid(req.authUser.uid);
}

// --- Auth Routes ---

app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const body = req.body ?? {};
    const validation = validateRegistrationInput({
      firstName: String(body.firstName ?? ''),
      middleName: String(body.middleName ?? ''),
      lastName: String(body.lastName ?? ''),
      course: String(body.course ?? ''),
      year: String(body.year ?? ''),
      section: String(body.section ?? ''),
      email: String(body.email ?? ''),
      password: String(body.password ?? ''),
      termsAccepted: Boolean(body.termsAccepted),
    });

    if (!validation.valid) {
      res.status(400).json({ error: 'Validation failed', errors: validation.errors });
      return;
    }

    const email = String(body.email).toLowerCase().trim();
    const existing = await findUserByEmail(email);
    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists.',
        errors: { email: 'Email is already registered.' },
      });
      return;
    }

    const passwordHash = await bcrypt.hash(String(body.password), 12);
    const uid = `local_${crypto.randomUUID()}`;
    const user = await createLocalStudentUser({
      uid,
      firstName: String(body.firstName),
      middleName: String(body.middleName ?? ''),
      lastName: String(body.lastName),
      course: String(body.course),
      year: String(body.year),
      section: String(body.section),
      email,
      passwordHash,
      termsAccepted: true,
    });

    await seedStarterWorkspaceIfEmpty(user.id);
    const overview = await getWorkspaceOverview(user.id);

    const token = signStudentJwt({ uid: user.uid, email: user.email });
    setSessionCookie(res, token);
    res.status(201).json({ token, overview });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Unable to create student account right now.' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').toLowerCase().trim();
    const password = String(req.body?.password ?? '');
    const twoFactorCode = String(req.body?.twoFactorCode ?? '').trim();

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await findUserByEmail(email);
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.twoFactorEnabled && user.twoFactorSecret) {
      if (!twoFactorCode) {
        res.status(200).json({
          requiresTwoFactor: true,
          previewCodeHint: computeTwoFactorCode(user.twoFactorSecret),
        });
        return;
      }
      if (!verifyTwoFactorCode(user.twoFactorSecret, twoFactorCode)) {
        res.status(401).json({ error: 'Invalid 6-digit two-factor verification code.' });
        return;
      }
    }

    await seedStarterWorkspaceIfEmpty(user.id);
    const overview = await getWorkspaceOverview(user.id);
    const token = signStudentJwt({ uid: user.uid, email: user.email });
    setSessionCookie(res, token);
    res.json({ token, overview });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/demo', authLimiter, async (_req, res) => {
  try {
    const demoEmail = 'zhacary.marikit@bsit.university.edu';
    let user = await findUserByEmail(demoEmail);

    if (!user) {
      const demoHash = await bcrypt.hash('DemoStudent#2026', 10);
      user = await createLocalStudentUser({
        uid: `local_demo_${crypto.randomUUID()}`,
        firstName: 'Zhacary',
        middleName: '',
        lastName: 'Marikit',
        course: 'BS Information Technology',
        year: '2nd Year',
        section: 'BSIT-1d',
        email: demoEmail,
        passwordHash: demoHash,
        termsAccepted: true,
      });
    }

    await seedStarterWorkspaceIfEmpty(user.id);
    const overview = await getWorkspaceOverview(user.id);
    const token = signStudentJwt({ uid: user.uid, email: user.email });
    setSessionCookie(res, token);
    res.json({ token, overview });
  } catch (error) {
    console.error('Demo auth error:', error);
    res.status(500).json({ error: 'Unable to open demo workspace.' });
  }
});

app.post('/api/auth/google-sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(404).json({ error: 'User record not found.' });
      return;
    }

    if (!dbUser.termsAccepted || !dbUser.firstName || !dbUser.lastName) {
      res.json({
        needsOnboarding: true,
        user: {
          email: dbUser.email,
          firstName: dbUser.firstName,
          middleName: dbUser.middleName,
          lastName: dbUser.lastName,
          course: dbUser.course,
          year: dbUser.year,
          section: dbUser.section,
          termsAccepted: dbUser.termsAccepted,
        },
      });
      return;
    }

    await seedStarterWorkspaceIfEmpty(dbUser.id);
    const overview = await getWorkspaceOverview(dbUser.id);
    res.json({ needsOnboarding: false, overview });
  } catch (error) {
    console.error('Google sync error:', error);
    res.status(500).json({ error: 'Failed to synchronize Google account.' });
  }
});

app.post('/api/auth/complete-onboarding', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(404).json({ error: 'User record not found.' });
      return;
    }

    const firstName = String(req.body?.firstName ?? '').trim();
    const middleName = String(req.body?.middleName ?? '').trim();
    const lastName = String(req.body?.lastName ?? '').trim();
    const course = String(req.body?.course ?? '').trim();
    const year = String(req.body?.year ?? '').trim();
    const section = String(req.body?.section ?? '').trim();
    const termsAccepted = Boolean(req.body?.termsAccepted);

    if (!firstName || !lastName || !course || !year || !section || !termsAccepted) {
      res.status(400).json({
        error: 'Complete all academic profile fields and accept Terms & Policy.',
      });
      return;
    }

    await db
      .update(users)
      .set({
        firstName,
        middleName,
        lastName,
        course,
        year,
        section,
        termsAccepted: true,
      })
      .where(eq(users.id, dbUser.id));

    await seedStarterWorkspaceIfEmpty(dbUser.id);
    const overview = await getWorkspaceOverview(dbUser.id);
    res.json({ overview });
  } catch (error) {
    console.error('Onboarding completion error:', error);
    res.status(500).json({ error: 'Failed to complete onboarding.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

// --- Session Probe (200 OK even when unauthenticated to avoid console 401 on boot) ---

app.get('/api/auth/session', async (req: AuthRequest, res) => {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
    let verified: { uid: string; email: string; authMethod: 'firebase' | 'jwt' } | null = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      verified = verifyStudentJwt(token);
      if (!verified && token) {
        try {
          const decoded = await adminAuth.verifyIdToken(token);
          verified = { uid: decoded.uid, email: decoded.email ?? '', authMethod: 'firebase' };
        } catch {
          verified = null;
        }
      }
    } else if (typeof cookieToken === 'string' && cookieToken.length > 0) {
      verified = verifyStudentJwt(cookieToken);
    }

    if (!verified) {
      res.json({ authenticated: false });
      return;
    }

    req.authUser = verified;
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.json({ authenticated: false });
      return;
    }
    if (!dbUser.termsAccepted || !dbUser.firstName) {
      res.json({ authenticated: true, needsOnboarding: true, email: dbUser.email });
      return;
    }
    const overview = await getWorkspaceOverview(dbUser.id);
    res.json({ authenticated: true, needsOnboarding: false, overview });
  } catch (error) {
    console.error('Session probe error:', error);
    res.json({ authenticated: false });
  }
});

// --- Workspace Overview ---

app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Session user not found.' });
      return;
    }
    if (!dbUser.termsAccepted || !dbUser.firstName) {
      res.status(200).json({ needsOnboarding: true, email: dbUser.email });
      return;
    }
    const overview = await getWorkspaceOverview(dbUser.id);
    res.json({ needsOnboarding: false, overview });
  } catch (error) {
    console.error('Workspace fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch workspace.' });
  }
});

// --- Subjects ---

app.post('/api/subjects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const subjectCode = String(req.body?.subjectCode ?? '').trim().slice(0, 24);
    const subjectName = String(req.body?.subjectName ?? '').trim().slice(0, 120);
    const semester = String(
      req.body?.semester ?? '1st Semester 2026-2027',
    ).trim();
    const instructor = String(req.body?.instructor ?? 'Faculty Staff').trim();

    if (!subjectCode || !subjectName) {
      res.status(400).json({ error: 'Subject code and name are required.' });
      return;
    }

    const [created] = await db
      .insert(subjects)
      .values({
        userId: dbUser.id,
        subjectCode,
        subjectName,
        semester,
        instructor,
      })
      .returning();

    await logActivity({
      userId: dbUser.id,
      fileId: null,
      fileName: `${subjectCode} — ${subjectName}`,
      actionType: 'created',
      details: 'Created subject folder',
    });

    res.status(201).json({ subject: created });
  } catch (error) {
    console.error('Create subject error:', error);
    res.status(500).json({ error: 'Failed to create subject.' });
  }
});

// --- Files CRUD & Encrypted Storage ---

app.post('/api/files', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const rawName = String(req.body?.fileName ?? '').trim();
    if (!rawName) {
      res.status(400).json({ error: 'File name is required.' });
      return;
    }
    const safeName = sanitizeFileName(rawName);
    const content = String(req.body?.content ?? '');
    const buffer = Buffer.from(content, 'utf8');

    const scan = scanUploadSafety(safeName, buffer);
    if (!scan.safe) {
      res.status(400).json({ error: scan.reason });
      return;
    }

    const subjectId =
      req.body?.subjectId !== undefined && req.body?.subjectId !== null
        ? Number(req.body.subjectId)
        : null;

    const created = await createEncryptedFileForUser({
      userId: dbUser.id,
      subjectId: Number.isFinite(subjectId) ? subjectId : null,
      fileName: safeName,
      buffer,
      sourceDevice: String(req.body?.sourceDevice ?? 'Workspace Editor'),
      actionType: 'created',
    });

    res.status(201).json({ file: created });
  } catch (error) {
    console.error('Create file error:', error);
    res.status(500).json({ error: 'Failed to create file.' });
  }
});

app.post(
  '/api/files/upload',
  requireAuth,
  upload.single('file'),
  async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const uploaded = req.file;
      if (!uploaded) {
        res.status(400).json({ error: 'No file selected for upload.' });
        return;
      }

      const safeName = sanitizeFileName(uploaded.originalname);
      const scan = scanUploadSafety(safeName, uploaded.buffer);
      if (!scan.safe) {
        res.status(400).json({ error: scan.reason });
        return;
      }

      const subjectId = req.body?.subjectId ? Number(req.body.subjectId) : null;
      const sourceDevice = String(
        req.body?.sourceDevice ?? 'Local Device Bridge',
      ).slice(0, 60);

      const created = await createEncryptedFileForUser({
        userId: dbUser.id,
        subjectId: Number.isFinite(subjectId) ? subjectId : null,
        fileName: safeName,
        buffer: uploaded.buffer,
        sourceDevice,
        actionType: 'imported',
      });

      res.status(201).json({ file: created });
    } catch (error) {
      console.error('File upload error:', error);
      res.status(500).json({ error: 'Failed to import uploaded file.' });
    }
  },
);

app.get('/api/files/:id/content', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const fileId = Number(req.params['id']);
    if (!Number.isFinite(fileId)) {
      res.status(400).json({ error: 'Invalid file ID.' });
      return;
    }

    const result = await getDecryptedFileForUser(dbUser.id, fileId);
    if (!result) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const { file, buffer } = result;

    if (req.query['format'] === 'docx-html' && file.fileType === 'docx') {
      try {
        const extracted = await mammoth.convertToHtml({ buffer });
        res.json({ html: extracted.value });
      } catch {
        res.json({
          html: `<p>${buffer.toString('utf8').replace(/[<>]/g, '')}</p>`,
        });
      }
      return;
    }

    if (req.query['format'] === 'text') {
      res.json({ content: buffer.toString('utf8') });
      return;
    }

    const disposition =
      req.query['download'] === '1'
        ? `attachment; filename="${file.fileName}"`
        : `inline; filename="${file.fileName}"`;

    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', disposition);
    res.send(buffer);
  } catch (error) {
    console.error('Read file content error:', error);
    res.status(500).json({ error: 'Unable to decrypt file contents.' });
  }
});

app.patch('/api/files/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const fileId = Number(req.params['id']);
    if (!Number.isFinite(fileId)) {
      res.status(400).json({ error: 'Invalid file ID.' });
      return;
    }

    const updated = await updateEncryptedFileForUser({
      userId: dbUser.id,
      fileId,
      newName:
        typeof req.body?.fileName === 'string' ? req.body.fileName : undefined,
      newContent:
        typeof req.body?.content === 'string' ? req.body.content : undefined,
      subjectId:
        req.body?.subjectId !== undefined
          ? req.body.subjectId === null
            ? null
            : Number(req.body.subjectId)
          : undefined,
    });

    if (!updated) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    res.json({ file: updated });
  } catch (error) {
    console.error('Update file error:', error);
    res.status(500).json({ error: 'Failed to update file.' });
  }
});

app.delete('/api/files/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const fileId = Number(req.params['id']);
    if (!Number.isFinite(fileId)) {
      res.status(400).json({ error: 'Invalid file ID.' });
      return;
    }

    const deleted = await deleteFileForUser(dbUser.id, fileId);
    if (!deleted) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    res.json({ ok: true });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({ error: 'Failed to delete file.' });
  }
});

app.post('/api/files/:id/share', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const fileId = Number(req.params['id']);
    const target =
      req.body?.target === 'Facebook' ? 'Facebook' : 'Google Drive';

    const shared = await markFileShared(dbUser.id, fileId, target);
    if (!shared) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const baseUrl = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;
    const shareUrl = `${baseUrl.replace(/\/$/, '')}/?shared=${shared.shareToken}`;

    res.json({ shareToken: shared.shareToken, shareUrl, target });
  } catch (error) {
    console.error('Share file error:', error);
    res.status(500).json({ error: 'Failed to share file.' });
  }
});

// --- Cross-Platform Device Bridge ---

app.post('/api/devices/connect', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const platform = req.body?.platform;
    if (!['android', 'windows', 'macos'].includes(platform)) {
      res.status(400).json({ error: 'Unsupported device platform.' });
      return;
    }

    const allowDataFiles = Boolean(req.body?.allowDataFiles);
    const allowNetworkSync = Boolean(req.body?.allowNetworkSync);

    if (!allowDataFiles || !allowNetworkSync) {
      res.status(400).json({
        error:
          'Both "Allow Data Files Connected" and "Allow User File/Networks to Comply with Connect" permissions are required.',
      });
      return;
    }

    const deviceName = String(
      req.body?.deviceName ?? `${platform.toUpperCase()} Device`,
    ).slice(0, 80);
    const folderPath = String(req.body?.folderPath ?? '/AcademicSync').slice(
      0,
      200,
    );

    const [device] = await db
      .insert(deviceConnections)
      .values({
        userId: dbUser.id,
        platform,
        deviceName,
        folderPath,
        allowDataFiles,
        allowNetworkSync,
      })
      .returning();

    await logActivity({
      userId: dbUser.id,
      fileId: null,
      fileName: deviceName,
      actionType: 'imported',
      details: `Connected ${platform} bridge (${folderPath})`,
    });

    res.status(201).json({ device });
  } catch (error) {
    console.error('Device connect error:', error);
    res.status(500).json({ error: 'Failed to register device connection.' });
  }
});

// --- Integrated AI Code Generator & Analyzer ---

app.post('/api/ai/analyze', requireAuth, aiLimiter, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const action = req.body?.action as AiCodeAction;
    if (!['generate', 'debug', 'explain', 'optimize'].includes(action)) {
      res.status(400).json({ error: 'Unsupported AI code action.' });
      return;
    }

    const code = String(req.body?.code ?? '');
    const language = String(req.body?.language ?? 'plaintext').slice(0, 40);
    const fileName = String(req.body?.fileName ?? 'untitled.txt').slice(0, 120);
    const prompt = String(req.body?.prompt ?? '').slice(0, 2000);
    const fileId = req.body?.fileId ? Number(req.body.fileId) : null;

    const analysis = await analyzeStudentCode({
      action,
      code,
      language,
      fileName,
      prompt,
    });

    await logActivity({
      userId: dbUser.id,
      fileId: Number.isFinite(fileId) ? fileId : null,
      fileName,
      actionType: 'analyzed',
      details: `AI ${action} run on ${language}`,
    });

    res.json({ analysis });
  } catch (error) {
    console.error('AI analysis error:', error);
    const message =
      error instanceof Error ? error.message : 'AI analysis failed.';
    res.status(500).json({ error: message });
  }
});

// --- Phase #3 Settings ---

app.patch('/api/settings/theme', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const current = dbUser.themePreference ?? DEFAULT_THEME_PREFERENCE;
    const mode = ['light', 'dark', 'high-contrast'].includes(req.body?.mode)
      ? req.body.mode
      : current.mode;
    const accent =
      typeof req.body?.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.accent)
        ? req.body.accent
        : current.accent;
    const fontSize =
      typeof req.body?.fontSize === 'number' &&
      req.body.fontSize >= 12 &&
      req.body.fontSize <= 20
        ? req.body.fontSize
        : current.fontSize;
    const customAttachment =
      req.body?.customAttachment === null ||
      typeof req.body?.customAttachment === 'string'
        ? req.body.customAttachment
        : current.customAttachment;

    const updated = await updateThemePreferenceForUser(dbUser.id, {
      mode,
      accent,
      fontSize,
      customAttachment,
    });

    res.json({ themePreference: updated });
  } catch (error) {
    console.error('Theme settings error:', error);
    res.status(500).json({ error: 'Failed to update theme preference.' });
  }
});

app.post('/api/settings/2fa/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const enable = Boolean(req.body?.enable);
    if (enable) {
      const secret = dbUser.twoFactorSecret || generateTwoFactorSecret();
      await db
        .update(users)
        .set({ twoFactorEnabled: true, twoFactorSecret: secret })
        .where(eq(users.id, dbUser.id));
      res.json({
        twoFactorEnabled: true,
        currentCodePreview: computeTwoFactorCode(secret),
      });
    } else {
      await db
        .update(users)
        .set({ twoFactorEnabled: false })
        .where(eq(users.id, dbUser.id));
      res.json({ twoFactorEnabled: false });
    }
  } catch (error) {
    console.error('2FA toggle error:', error);
    res.status(500).json({ error: 'Failed to update 2FA setting.' });
  }
});

app.delete('/api/settings/account', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await resolveDbUser(req);
    if (!dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const password = String(req.body?.password ?? '');
    const confirmEmail = String(req.body?.confirmEmail ?? '').toLowerCase().trim();

    if (dbUser.passwordHash) {
      if (!password) {
        res.status(400).json({ error: 'Password confirmation is required to delete your account.' });
        return;
      }
      const valid = await bcrypt.compare(password, dbUser.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Incorrect password. Account deletion cancelled.' });
        return;
      }
    } else if (confirmEmail !== dbUser.email.toLowerCase()) {
      res.status(400).json({
        error: 'Type your exact account email to confirm deletion.',
      });
      return;
    }

    await db.delete(users).where(eq(users.id, dbUser.id));
    clearSessionCookie(res);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ error: 'Failed to delete account.' });
  }
});

app.get('/api/app/download', (req, res) => {
  try {
    const format = String(req.query['format'] ?? 'zip').toLowerCase();
    const envUrl = process.env['APP_URL'];
    const hostHeader = req.get('host');
    const resolvedAppUrl =
      hostHeader
        ? `${req.protocol}://${hostHeader}/`
        : envUrl && envUrl !== 'MY_APP_URL'
          ? envUrl
          : 'http://localhost:3000/';

    res.setHeader('Cache-Control', 'no-store');

    if (format === 'launcher') {
      const html = buildAppLauncherHtml(resolvedAppUrl);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="File-Code-Manager-Launcher.html"',
      );
      res.send(html);
      return;
    }

    const zipBuffer = buildAppPackageZip(process.cwd(), resolvedAppUrl);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="File-Code-Manager-App.zip"',
    );
    res.setHeader('Content-Length', String(zipBuffer.byteLength));
    res.send(zipBuffer);
  } catch (error) {
    console.error('App download error:', error);
    res.status(500).json({ error: 'Failed to prepare app download package.' });
  }
});

// --- Server Boot & Vite / Static Middleware ---

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`File Code Manager listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
