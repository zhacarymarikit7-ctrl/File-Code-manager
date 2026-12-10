import test from 'node:test';
import assert from 'node:assert/strict';
import mammoth from 'mammoth';
import {
  classifyFile,
  computeStorageBreakdown,
  formatBytes,
  sanitizeFileName,
  scanUploadSafety,
  validateRegistrationInput,
} from './validation';
import { createSimpleDocxBuffer, createSimplePdfBuffer } from './docxBuilder';
import { buildAppLauncherHtml, buildAppPackageZip } from './appPackage';
import { tokenizeCodeLine } from '../utils/syntaxHighlight';

test('validateRegistrationInput rejects missing fields and unchecked terms', () => {
  const res = validateRegistrationInput({
    firstName: 'A',
    middleName: '',
    lastName: '',
    course: '',
    year: '',
    section: '',
    email: 'bad-email',
    password: '123',
    termsAccepted: false,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.firstName);
  assert.ok(res.errors.lastName);
  assert.ok(res.errors.email);
  assert.ok(res.errors.password);
  assert.ok(res.errors.termsAccepted);
});

test('validateRegistrationInput accepts complete student details', () => {
  const res = validateRegistrationInput({
    firstName: 'Maya',
    middleName: 'Reyes',
    lastName: 'Santos',
    course: 'BS Computer Science',
    year: '2nd Year',
    section: 'BSCS-2A',
    email: 'maya@cs.edu',
    password: 'StrongPassword123',
    termsAccepted: true,
  });
  assert.equal(res.valid, true);
  assert.deepEqual(res.errors, {});
});

test('classifyFile categorizes code, web, pdf, docx, and png files', () => {
  assert.equal(classifyFile('lab.py').fileType, 'code');
  assert.equal(classifyFile('lab.py').language, 'python');
  assert.equal(classifyFile('index.html').fileType, 'web');
  assert.equal(classifyFile('syllabus.pdf').fileType, 'pdf');
  assert.equal(classifyFile('report.docx').fileType, 'docx');
  assert.equal(classifyFile('diagram.png').fileType, 'png');
});

test('sanitizeFileName strips path traversal and unsafe characters', () => {
  assert.equal(sanitizeFileName('../../etc/passwd.txt'), 'etc_passwd.txt');
  assert.equal(sanitizeFileName('Lab 01 (Final).py'), 'Lab 01 (Final).py');
});

test('scanUploadSafety blocks disguised executable binaries', () => {
  const peExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03]);
  const res = scanUploadSafety('notes.pdf', peExe);
  assert.equal(res.safe, false);

  const validText = Buffer.from('print("hello world")', 'utf8');
  assert.equal(scanUploadSafety('hello.py', validText).safe, true);
});

test('computeStorageBreakdown calculates used, available, and percentage', () => {
  const breakdown = computeStorageBreakdown(
    [
      { fileType: 'code', fileSize: 2048 },
      { fileType: 'pdf', fileSize: 8192 },
    ],
    102400,
  );
  assert.equal(breakdown.usedBytes, 10240);
  assert.equal(breakdown.availableBytes, 92160);
  assert.equal(breakdown.usedPercent, 10);
  assert.equal(formatBytes(10240), '10 KB');
});

test('createSimpleDocxBuffer produces a valid DOCX readable by mammoth', async () => {
  const buf = createSimpleDocxBuffer('Lab Sheet', ['Task 1: Build binary search']);
  const result = await mammoth.extractRawText({ buffer: buf });
  assert.match(result.value, /Lab Sheet/);
  assert.match(result.value, /Task 1: Build binary search/);
});

test('createSimplePdfBuffer produces valid PDF header and EOF marker', () => {
  const buf = createSimplePdfBuffer('CC101 Notes', ['Line 1']);
  const text = buf.toString('utf8');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});

test('tokenizeCodeLine identifies python comments and keywords', () => {
  const commentTokens = tokenizeCodeLine('# comment line', 'python');
  assert.equal(commentTokens[0].type, 'comment');

  const codeTokens = tokenizeCodeLine('def solve(n): return n + 1', 'python');
  assert.ok(codeTokens.some((t) => t.text === 'def' && t.type === 'keyword'));
  assert.ok(codeTokens.some((t) => t.text === '1' && t.type === 'number'));
});

test('buildAppLauncherHtml and buildAppPackageZip produce valid downloadable app artifacts', () => {
  const html = buildAppLauncherHtml('https://example.run.app/');
  assert.match(html, /File Code Manager/);
  assert.match(html, /https:\/\/example\.run\.app\//);

  const zip = buildAppPackageZip(process.cwd(), 'https://example.run.app/');
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  const zipStr = zip.toString('latin1');
  assert.ok(zipStr.includes('File-Code-Manager/Launch-File-Code-Manager.html'));
  assert.ok(zipStr.includes('File-Code-Manager/package.json'));
  assert.ok(!zipStr.includes('File-Code-Manager/firebase-applet-config.json'));
  assert.ok(!zipStr.includes('File-Code-Manager/.env\u0000'));
});
