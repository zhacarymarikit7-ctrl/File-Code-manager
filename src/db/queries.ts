import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityLogs,
  DEFAULT_THEME_PREFERENCE,
  deviceConnections,
  files,
  subjects,
  users,
  type ThemePreference,
} from './schema.ts';
import { decryptPayload, encryptPayload } from '../lib/crypto.ts';
import { createSimplePdfBuffer } from '../lib/docxBuilder.ts';
import { classifyFile, computeStorageBreakdown, sanitizeFileName } from '../lib/validation.ts';

export async function findUserByEmail(email: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase().trim()))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database findUserByEmail failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function findUserByUid(uid: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database findUserByUid failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertGoogleUser(uid: string, email: string) {
  try {
    const existing = await findUserByUid(uid);
    if (existing) {
      return existing;
    }
    const normalizedEmail = email.toLowerCase().trim();
    const byEmail = normalizedEmail ? await findUserByEmail(normalizedEmail) : null;
    if (byEmail) {
      const updated = await db
        .update(users)
        .set({ uid })
        .where(eq(users.id, byEmail.id))
        .returning();
      return updated[0];
    }
    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail || `${uid}@student.local`,
        firstName: '',
        middleName: '',
        lastName: '',
        course: 'BS Computer Science',
        year: '1st Year',
        section: 'A',
        termsAccepted: false,
        themePreference: DEFAULT_THEME_PREFERENCE,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: normalizedEmail || `${uid}@student.local` },
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database upsertGoogleUser failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function createLocalStudentUser(params: {
  uid: string;
  firstName: string;
  middleName: string;
  lastName: string;
  course: string;
  year: string;
  section: string;
  email: string;
  passwordHash: string;
  termsAccepted: boolean;
}) {
  try {
    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        firstName: params.firstName.trim(),
        middleName: params.middleName.trim(),
        lastName: params.lastName.trim(),
        course: params.course.trim(),
        year: params.year.trim(),
        section: params.section.trim(),
        email: params.email.toLowerCase().trim(),
        passwordHash: params.passwordHash,
        termsAccepted: params.termsAccepted,
        themePreference: DEFAULT_THEME_PREFERENCE,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database createLocalStudentUser failed:', error);
    throw new Error('Account creation failed. Please check your details.', { cause: error });
  }
}

export async function seedStarterWorkspaceIfEmpty(userId: number) {
  try {
    const existingSubjects = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.userId, userId))
      .limit(1);

    if (existingSubjects.length > 0) {
      return;
    }

    const insertedSubjects = await db
      .insert(subjects)
      .values([
        {
          userId,
          subjectCode: 'CC101',
          subjectName: 'Introduction to Computing',
          semester: '1st Semester 2026-2027',
          instructor: 'Prof. Elena Navarro',
        },
        {
          userId,
          subjectCode: 'CC102',
          subjectName: 'Computer Programming',
          semester: '1st Semester 2026-2027',
          instructor: 'Engr. Marco Villanueva',
        },
        {
          userId,
          subjectCode: 'IT204',
          subjectName: 'Web Systems & Technologies',
          semester: '1st Semester 2026-2027',
          instructor: 'Prof. Hannah Lim',
        },
      ])
      .returning();

    const introSubject = insertedSubjects[0];
    const progSubject = insertedSubjects[1];
    const webSubject = insertedSubjects[2];

    const starterCodePy = `# Lab 03: Binary Search & Complexity Analysis
# Course: Computer Programming (CC102)

def binary_search(sorted_items: list[int], target: int) -> int:
    """Return index of target in sorted_items, or -1 if absent."""
    low, high = 0, len(sorted_items) - 1
    while low <= high:
        mid = (low + high) // 2
        if sorted_items[mid] == target:
            return mid
        if sorted_items[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1

if __name__ == "__main__":
    scores = [68, 74, 81, 88, 92, 95, 99]
    print("Index of 92:", binary_search(scores, 92))
`;

    const starterWebHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: system-ui, sans-serif; padding: 24px; background: #0d1117; color: #e6edf3; }
    .card { max-width: 440px; margin: 0 auto; background: #161b22; border: 1px solid #2a313c; border-radius: 12px; padding: 20px; }
    h1 { font-size: 18px; margin: 0 0 8px; }
    p { font-size: 14px; color: #8b949e; margin: 0 0 16px; }
    button { background: #f5c451; color: #0d1117; border: 0; border-radius: 8px; padding: 8px 14px; cursor: pointer; font-weight: 600; }
    #output { margin-top: 12px; font-family: monospace; font-size: 13px; color: #f5c451; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Lab Activity: GPA Calculator</h1>
    <p>Interactive web prototype for IT204 Web Systems.</p>
    <button onclick="computeGpa()">Calculate Sample Term GPA</button>
    <div id="output">Click the button to run script.</div>
  </div>
  <script>
    function computeGpa() {
      const grades = [1.25, 1.5, 1.75, 1.25];
      const avg = (grades.reduce((a, b) => a + b, 0) / grades.length).toFixed(2);
      document.getElementById('output').textContent = 'Computed Term GPA: ' + avg;
    }
  </script>
</body>
</html>`;

    const starterPdf = createSimplePdfBuffer('CC101: Introduction to Computing — Lab Guide', [
      'Module 1: Von Neumann Architecture & Memory Hierarchy',
      '1. Control Unit (CU) fetches and decodes instructions.',
      '2. Arithmetic Logic Unit (ALU) executes integer & logic ops.',
      '3. L1/L2/L3 Cache bridges CPU registers and main RAM.',
      '4. System Bus carries Control, Data, and Address signals.',
    ]);

    const seedItems: Array<{
      subjectId: number;
      fileName: string;
      buffer: Buffer;
      sourceDevice: string;
    }> = [
      {
        subjectId: progSubject.id,
        fileName: 'binary_search_lab.py',
        buffer: Buffer.from(starterCodePy, 'utf8'),
        sourceDevice: 'Workspace Editor',
      },
      {
        subjectId: webSubject.id,
        fileName: 'gpa_calculator_lab.html',
        buffer: Buffer.from(starterWebHtml, 'utf8'),
        sourceDevice: 'Workspace Editor',
      },
      {
        subjectId: introSubject.id,
        fileName: 'CC101_Architecture_Guide.pdf',
        buffer: starterPdf,
        sourceDevice: 'Windows File Explorer',
      },
    ];

    for (const item of seedItems) {
      const safeName = sanitizeFileName(item.fileName);
      const { fileType, language, mimeType } = classifyFile(safeName);
      const { encryptedPayload, encryptionIv } = encryptPayload(item.buffer);

      const [inserted] = await db
        .insert(files)
        .values({
          userId,
          subjectId: item.subjectId,
          fileName: safeName,
          fileType,
          language,
          mimeType,
          storageUrl: `aes256://vault/${crypto.randomUUID()}`,
          encryptedPayload,
          encryptionIv,
          sourceDevice: item.sourceDevice,
          fileSize: item.buffer.byteLength,
        })
        .returning();

      await db.insert(activityLogs).values({
        userId,
        fileId: inserted.id,
        fileName: inserted.fileName,
        actionType: 'created',
        details: item.sourceDevice,
      });
    }

    await db.insert(activityLogs).values([
      {
        userId,
        fileId: null,
        fileName: 'CC102_Lab_Sheet_03.docx',
        actionType: 'created',
        details: 'macOS Finder',
      },
      {
        userId,
        fileId: null,
        fileName: 'System_Architecture_Diagram.png',
        actionType: 'created',
        details: 'Android File Manager',
      },
      {
        userId,
        fileId: null,
        fileName: 'System_Architecture_Diagram.png',
        actionType: 'deleted',
        details: 'Workspace',
      },
      {
        userId,
        fileId: null,
        fileName: 'CC102_Lab_Sheet_03.docx',
        actionType: 'deleted',
        details: 'Workspace',
      },
    ]);

    await db.insert(deviceConnections).values([
      {
        userId,
        platform: 'windows',
        deviceName: 'Windows Lab Laptop',
        folderPath: 'C:\\Users\\Zhacary\\Documents\\Coursework',
        allowDataFiles: true,
        allowNetworkSync: true,
      },
      {
        userId,
        platform: 'android',
        deviceName: 'Android Campus Tablet',
        folderPath: '/storage/emulated/0/Documents/AcademicSync',
        allowDataFiles: true,
        allowNetworkSync: false,
      },
    ]);
  } catch (error) {
    console.error('Starter workspace seeding failed:', error);
    throw new Error('Failed to initialize workspace folders.', { cause: error });
  }
}

export async function getWorkspaceOverview(userId: number) {
  try {
    const [userRow] = await db
      .select({
        id: users.id,
        uid: users.uid,
        firstName: users.firstName,
        middleName: users.middleName,
        lastName: users.lastName,
        course: users.course,
        year: users.year,
        section: users.section,
        email: users.email,
        twoFactorEnabled: users.twoFactorEnabled,
        termsAccepted: users.termsAccepted,
        themePreference: users.themePreference,
        storageQuotaBytes: users.storageQuotaBytes,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const userSubjects = await db
      .select()
      .from(subjects)
      .where(eq(subjects.userId, userId))
      .orderBy(subjects.id);

    const userFiles = await db
      .select({
        id: files.id,
        userId: files.userId,
        subjectId: files.subjectId,
        fileName: files.fileName,
        fileType: files.fileType,
        language: files.language,
        mimeType: files.mimeType,
        storageUrl: files.storageUrl,
        sourceDevice: files.sourceDevice,
        fileSize: files.fileSize,
        shareToken: files.shareToken,
        createdAt: files.createdAt,
        updatedAt: files.updatedAt,
      })
      .from(files)
      .where(eq(files.userId, userId))
      .orderBy(desc(files.updatedAt));

    const recentLogs = await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.userId, userId))
      .orderBy(desc(activityLogs.timestamp))
      .limit(30);

    const devices = await db
      .select()
      .from(deviceConnections)
      .where(eq(deviceConnections.userId, userId))
      .orderBy(desc(deviceConnections.lastSyncedAt));

    const storage = computeStorageBreakdown(
      userFiles,
      userRow?.storageQuotaBytes ?? 104857600,
    );

    return {
      user: userRow,
      subjects: userSubjects,
      files: userFiles,
      activityLogs: recentLogs,
      devices,
      storage,
    };
  } catch (error) {
    console.error('Database getWorkspaceOverview failed:', error);
    throw new Error('Failed to load workspace overview.', { cause: error });
  }
}

export async function getDecryptedFileForUser(userId: number, fileId: number) {
  try {
    const rows = await db
      .select()
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.userId, userId)))
      .limit(1);
    const file = rows[0];
    if (!file) return null;

    const buffer = decryptPayload(file.encryptedPayload, file.encryptionIv);
    return { file, buffer };
  } catch (error) {
    console.error('Database getDecryptedFileForUser failed:', error);
    throw new Error('Failed to read encrypted file.', { cause: error });
  }
}

export async function createEncryptedFileForUser(params: {
  userId: number;
  subjectId: number | null;
  fileName: string;
  buffer: Buffer;
  sourceDevice: string;
  actionType?: 'created' | 'imported';
}) {
  try {
    const safeName = sanitizeFileName(params.fileName);
    const { fileType, language, mimeType } = classifyFile(safeName);
    const { encryptedPayload, encryptionIv } = encryptPayload(params.buffer);

    const [created] = await db
      .insert(files)
      .values({
        userId: params.userId,
        subjectId: params.subjectId,
        fileName: safeName,
        fileType,
        language,
        mimeType,
        storageUrl: `aes256://vault/${crypto.randomUUID()}`,
        encryptedPayload,
        encryptionIv,
        sourceDevice: params.sourceDevice,
        fileSize: params.buffer.byteLength,
      })
      .returning({
        id: files.id,
        userId: files.userId,
        subjectId: files.subjectId,
        fileName: files.fileName,
        fileType: files.fileType,
        language: files.language,
        mimeType: files.mimeType,
        storageUrl: files.storageUrl,
        sourceDevice: files.sourceDevice,
        fileSize: files.fileSize,
        shareToken: files.shareToken,
        createdAt: files.createdAt,
        updatedAt: files.updatedAt,
      });

    await db.insert(activityLogs).values({
      userId: params.userId,
      fileId: created.id,
      fileName: created.fileName,
      actionType: params.actionType ?? 'created',
      details: `Saved from ${params.sourceDevice}`,
    });

    return created;
  } catch (error) {
    console.error('Database createEncryptedFileForUser failed:', error);
    throw new Error('Failed to save file.', { cause: error });
  }
}

export async function updateEncryptedFileForUser(params: {
  userId: number;
  fileId: number;
  newName?: string;
  newContent?: string;
  subjectId?: number | null;
}) {
  try {
    const existingRows = await db
      .select()
      .from(files)
      .where(and(eq(files.id, params.fileId), eq(files.userId, params.userId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return null;

    const nextName = params.newName
      ? sanitizeFileName(params.newName)
      : existing.fileName;
    const classified = classifyFile(nextName);

    let nextPayload = existing.encryptedPayload;
    let nextIv = existing.encryptionIv;
    let nextSize = existing.fileSize;

    if (typeof params.newContent === 'string') {
      const buf = Buffer.from(params.newContent, 'utf8');
      const encrypted = encryptPayload(buf);
      nextPayload = encrypted.encryptedPayload;
      nextIv = encrypted.encryptionIv;
      nextSize = buf.byteLength;
    }

    const [updated] = await db
      .update(files)
      .set({
        fileName: nextName,
        fileType: params.newName ? classified.fileType : existing.fileType,
        language: params.newName ? classified.language : existing.language,
        mimeType: params.newName ? classified.mimeType : existing.mimeType,
        subjectId:
          params.subjectId !== undefined ? params.subjectId : existing.subjectId,
        encryptedPayload: nextPayload,
        encryptionIv: nextIv,
        fileSize: nextSize,
        updatedAt: new Date(),
      })
      .where(and(eq(files.id, params.fileId), eq(files.userId, params.userId)))
      .returning({
        id: files.id,
        userId: files.userId,
        subjectId: files.subjectId,
        fileName: files.fileName,
        fileType: files.fileType,
        language: files.language,
        mimeType: files.mimeType,
        storageUrl: files.storageUrl,
        sourceDevice: files.sourceDevice,
        fileSize: files.fileSize,
        shareToken: files.shareToken,
        createdAt: files.createdAt,
        updatedAt: files.updatedAt,
      });

    await db.insert(activityLogs).values({
      userId: params.userId,
      fileId: updated.id,
      fileName: updated.fileName,
      actionType: 'edited',
      details:
        params.newName && params.newName !== existing.fileName
          ? `Renamed from ${existing.fileName}`
          : 'Updated file content',
    });

    return updated;
  } catch (error) {
    console.error('Database updateEncryptedFileForUser failed:', error);
    throw new Error('Failed to update file.', { cause: error });
  }
}

export async function deleteFileForUser(userId: number, fileId: number) {
  try {
    const existingRows = await db
      .select({ id: files.id, fileName: files.fileName })
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.userId, userId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return false;

    await db.insert(activityLogs).values({
      userId,
      fileId: null,
      fileName: existing.fileName,
      actionType: 'deleted',
      details: 'Removed from workspace storage',
    });

    await db
      .delete(files)
      .where(and(eq(files.id, fileId), eq(files.userId, userId)));
    return true;
  } catch (error) {
    console.error('Database deleteFileForUser failed:', error);
    throw new Error('Failed to delete file.', { cause: error });
  }
}

export async function markFileShared(
  userId: number,
  fileId: number,
  target: 'Google Drive' | 'Facebook',
) {
  try {
    const shareToken = crypto.randomBytes(12).toString('hex');
    const [updated] = await db
      .update(files)
      .set({ shareToken, updatedAt: new Date() })
      .where(and(eq(files.id, fileId), eq(files.userId, userId)))
      .returning({
        id: files.id,
        fileName: files.fileName,
        shareToken: files.shareToken,
      });
    if (!updated) return null;

    await db.insert(activityLogs).values({
      userId,
      fileId: updated.id,
      fileName: updated.fileName,
      actionType: 'shared',
      details: `Shared via ${target}`,
    });

    return updated;
  } catch (error) {
    console.error('Database markFileShared failed:', error);
    throw new Error('Failed to share file.', { cause: error });
  }
}

export async function logActivity(params: {
  userId: number;
  fileId: number | null;
  fileName: string;
  actionType: 'created' | 'edited' | 'shared' | 'deleted' | 'imported' | 'analyzed';
  details: string;
}) {
  try {
    await db.insert(activityLogs).values(params);
  } catch (error) {
    console.error('Failed to record activity log:', error);
  }
}

export async function updateThemePreferenceForUser(
  userId: number,
  themePreference: ThemePreference,
) {
  try {
    const [updated] = await db
      .update(users)
      .set({ themePreference })
      .where(eq(users.id, userId))
      .returning({
        themePreference: users.themePreference,
      });
    return updated?.themePreference ?? themePreference;
  } catch (error) {
    console.error('Failed to update theme preference:', error);
    throw new Error('Failed to save theme settings.', { cause: error });
  }
}
