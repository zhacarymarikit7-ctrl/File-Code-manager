export type FileCategory = 'code' | 'web' | 'pdf' | 'docx' | 'png';

export interface RegistrationInput {
  firstName: string;
  middleName?: string;
  lastName: string;
  course: string;
  year: string;
  section: string;
  email: string;
  password: string;
  termsAccepted: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const ALLOWED_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.py',
  '.c',
  '.cpp',
  '.h',
  '.java',
  '.sql',
  '.json',
  '.md',
  '.txt',
  '.html',
  '.htm',
  '.css',
  '.pdf',
  '.docx',
  '.png',
  '.jpg',
  '.jpeg',
]);

export function validateRegistrationInput(
  input: RegistrationInput,
): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.firstName || input.firstName.trim().length < 2) {
    errors.firstName = 'First name must be at least 2 characters.';
  }
  if (!input.lastName || input.lastName.trim().length < 2) {
    errors.lastName = 'Last name must be at least 2 characters.';
  }
  if (!input.course || input.course.trim().length < 2) {
    errors.course = 'Course is required.';
  }
  if (!input.year || input.year.trim().length < 1) {
    errors.year = 'Year level is required.';
  }
  if (!input.section || input.section.trim().length < 1) {
    errors.section = 'Section is required.';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.email = 'Enter a valid university or personal email address.';
  }
  if (!input.password || input.password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  }
  if (!input.termsAccepted) {
    errors.termsAccepted =
      'You must accept the Terms and Academic Data Policy to continue.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sanitizeFileName(rawName: string): string {
  const base = rawName
    .replace(/\.\.+/g, '')
    .replace(/[/\\]+/g, '_')
    .replace(/[^\w.\- ()]/g, '')
    .replace(/^[._]+/, '')
    .trim();
  return base.slice(0, 120) || 'untitled.txt';
}

export function isAllowedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return false;
  return ALLOWED_EXTENSIONS.has(lower.slice(dotIdx));
}

export function classifyFile(fileName: string): {
  fileType: FileCategory;
  language: string;
  mimeType: string;
} {
  const lower = fileName.toLowerCase();
  const ext = lower.includes('.') ? lower.slice(lower.lastIndexOf('.')) : '';

  switch (ext) {
    case '.html':
    case '.htm':
      return { fileType: 'web', language: 'html', mimeType: 'text/html' };
    case '.css':
      return { fileType: 'web', language: 'css', mimeType: 'text/css' };
    case '.js':
    case '.jsx':
      return {
        fileType: 'code',
        language: 'javascript',
        mimeType: 'text/javascript',
      };
    case '.ts':
    case '.tsx':
      return {
        fileType: 'code',
        language: 'typescript',
        mimeType: 'text/typescript',
      };
    case '.py':
      return { fileType: 'code', language: 'python', mimeType: 'text/x-python' };
    case '.c':
    case '.cpp':
    case '.h':
      return { fileType: 'code', language: 'cpp', mimeType: 'text/x-c++src' };
    case '.java':
      return {
        fileType: 'code',
        language: 'java',
        mimeType: 'text/x-java-source',
      };
    case '.sql':
      return { fileType: 'code', language: 'sql', mimeType: 'application/sql' };
    case '.json':
      return {
        fileType: 'code',
        language: 'json',
        mimeType: 'application/json',
      };
    case '.md':
      return {
        fileType: 'code',
        language: 'markdown',
        mimeType: 'text/markdown',
      };
    case '.pdf':
      return { fileType: 'pdf', language: 'pdf', mimeType: 'application/pdf' };
    case '.docx':
      return {
        fileType: 'docx',
        language: 'docx',
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      };
    case '.png':
    case '.jpg':
    case '.jpeg':
      return {
        fileType: 'png',
        language: 'image',
        mimeType: ext === '.png' ? 'image/png' : 'image/jpeg',
      };
    default:
      return {
        fileType: 'code',
        language: 'plaintext',
        mimeType: 'text/plain',
      };
  }
}

export function scanUploadSafety(
  fileName: string,
  buffer: Buffer,
): { safe: boolean; reason?: string } {
  if (!isAllowedExtension(fileName)) {
    return {
      safe: false,
      reason:
        'Unsupported file extension. Allowed: code, HTML/CSS, PDF, DOCX, PNG/JPG.',
    };
  }
  if (buffer.byteLength > 10 * 1024 * 1024) {
    return { safe: false, reason: 'File exceeds the 10 MB single-file limit.' };
  }
  // Check for executable PE/ELF/Mach-O magic headers disguised with safe extensions
  if (buffer.byteLength >= 4) {
    const hex4 = buffer.subarray(0, 4).toString('hex').toLowerCase();
    if (
      hex4.startsWith('4d5a') || // MZ (Windows PE .exe/.dll)
      hex4 === '7f454c46' || // ELF binary
      hex4 === 'cafebabe' ||
      hex4 === 'feedface' ||
      hex4 === 'feedfacf'
    ) {
      return {
        safe: false,
        reason: 'Executable binary signatures are blocked by workspace security.',
      };
    }
  }
  return { safe: true };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function computeStorageBreakdown(
  files: Array<{ fileType: string; fileSize: number }>,
  quotaBytes: number,
) {
  const byType: Record<FileCategory, number> = {
    code: 0,
    web: 0,
    pdf: 0,
    docx: 0,
    png: 0,
  };
  let usedBytes = 0;

  for (const file of files) {
    const size = Math.max(0, Number(file.fileSize) || 0);
    usedBytes += size;
    if (file.fileType in byType) {
      byType[file.fileType as FileCategory] += size;
    }
  }

  const safeQuota = Math.max(1, quotaBytes);
  const availableBytes = Math.max(0, safeQuota - usedBytes);
  const usedPercent = Math.min(100, Number(((usedBytes / safeQuota) * 100).toFixed(2)));

  return {
    usedBytes,
    quotaBytes: safeQuota,
    availableBytes,
    usedPercent,
    byType,
  };
}
