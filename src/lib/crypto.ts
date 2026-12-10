import crypto from 'node:crypto';
import firebaseConfig from '../../firebase-applet-config.json';

const EPHEMERAL_FALLBACK = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  if (process.env['JWT_SECRET'] && process.env['JWT_SECRET'].length >= 16) {
    return process.env['JWT_SECRET'];
  }
  const envSeed = process.env['SQL_PASSWORD'] || process.env['GEMINI_API_KEY'];
  if (envSeed) {
    return crypto
      .scryptSync(envSeed, `jwt-${firebaseConfig.projectId}`, 32)
      .toString('hex');
  }
  return EPHEMERAL_FALLBACK;
}

function getEncryptionKey(): Buffer {
  const explicitKey = process.env['FILE_ENCRYPTION_KEY'];
  if (explicitKey && explicitKey.length >= 16) {
    return crypto.scryptSync(explicitKey, 'acad-workspace-aes-salt', 32);
  }
  const envSeed =
    process.env['SQL_PASSWORD'] ||
    process.env['SQL_USER'] ||
    EPHEMERAL_FALLBACK;
  return crypto.scryptSync(
    `${envSeed}:${firebaseConfig.projectId}`,
    'acad-workspace-aes-256-gcm',
    32,
  );
}

export function encryptPayload(data: Buffer | string): {
  encryptedPayload: string;
  encryptionIv: string;
} {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const input = typeof data === 'string' ? Buffer.from(data, 'utf8') : data;
  const encrypted = Buffer.concat([cipher.update(input), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedPayload: encrypted.toString('base64'),
    encryptionIv: `${iv.toString('hex')}:${authTag.toString('hex')}`,
  };
}

export function decryptPayload(
  encryptedPayload: string,
  encryptionIv: string,
): Buffer {
  const key = getEncryptionKey();
  const [ivHex, tagHex] = encryptionIv.split(':');
  if (!ivHex || !tagHex) {
    throw new Error('Invalid encryption metadata');
  }
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(tagHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedPayload, 'base64')),
    decipher.final(),
  ]);
}

export function generateTwoFactorSecret(): string {
  // 6-digit deterministic time-window secret seed
  return crypto.randomBytes(16).toString('hex').toUpperCase();
}

export function computeTwoFactorCode(secret: string, windowOffset = 0): string {
  const step = Math.floor(Date.now() / 30000) + windowOffset;
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(String(step))
    .digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1000000).padStart(6, '0');
}

export function verifyTwoFactorCode(secret: string, code: string): boolean {
  const normalized = code.trim();
  if (!/^\d{6}$/.test(normalized)) return false;
  return (
    computeTwoFactorCode(secret, 0) === normalized ||
    computeTwoFactorCode(secret, -1) === normalized ||
    computeTwoFactorCode(secret, 1) === normalized
  );
}
