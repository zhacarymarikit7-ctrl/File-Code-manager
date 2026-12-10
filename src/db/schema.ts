import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface ThemePreference {
  mode: 'light' | 'dark' | 'high-contrast';
  accent: string;
  fontSize: number;
  customAttachment: string | null;
}

export const DEFAULT_THEME_PREFERENCE: ThemePreference = {
  mode: 'dark',
  accent: '#F5C451',
  fontSize: 15,
  customAttachment: 'minimal',
};

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  firstName: text('first_name').notNull().default(''),
  middleName: text('middle_name').notNull().default(''),
  lastName: text('last_name').notNull().default(''),
  course: text('course').notNull().default('BS Computer Science'),
  year: text('year').notNull().default('1st Year'),
  section: text('section').notNull().default('A'),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
  twoFactorSecret: text('two_factor_secret'),
  termsAccepted: boolean('terms_accepted').notNull().default(false),
  themePreference: jsonb('theme_preference')
    .$type<ThemePreference>()
    .notNull()
    .default(DEFAULT_THEME_PREFERENCE),
  storageQuotaBytes: bigint('storage_quota_bytes', { mode: 'number' })
    .notNull()
    .default(104857600), // 100 MB default student quota
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subjectCode: text('subject_code').notNull(),
  subjectName: text('subject_name').notNull(),
  semester: text('semester').notNull().default('1st Semester 2026-2027'),
  instructor: text('instructor').notNull().default('Faculty Staff'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const files = pgTable('files', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subjectId: integer('subject_id').references(() => subjects.id, {
    onDelete: 'set null',
  }),
  fileName: text('file_name').notNull(),
  fileType: text('file_type').notNull(), // 'code' | 'web' | 'pdf' | 'docx' | 'png'
  language: text('language').notNull().default('plaintext'),
  mimeType: text('mime_type').notNull().default('text/plain'),
  storageUrl: text('storage_url').notNull(),
  encryptedPayload: text('encrypted_payload').notNull(),
  encryptionIv: text('encryption_iv').notNull(),
  sourceDevice: text('source_device').notNull().default('Workspace Editor'),
  fileSize: integer('file_size').notNull().default(0),
  shareToken: text('share_token'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fileId: integer('file_id').references(() => files.id, {
    onDelete: 'set null',
  }),
  fileName: text('file_name').notNull(),
  actionType: text('action_type').notNull(), // 'created' | 'edited' | 'shared' | 'deleted' | 'imported' | 'analyzed'
  details: text('details').notNull().default(''),
  timestamp: timestamp('timestamp').defaultNow().notNull(),
});

export const deviceConnections = pgTable('device_connections', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  platform: text('platform').notNull(), // 'android' | 'windows' | 'macos'
  deviceName: text('device_name').notNull(),
  folderPath: text('folder_path').notNull(),
  allowDataFiles: boolean('allow_data_files').notNull().default(false),
  allowNetworkSync: boolean('allow_network_sync').notNull().default(false),
  lastSyncedAt: timestamp('last_synced_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  subjects: many(subjects),
  files: many(files),
  activityLogs: many(activityLogs),
  deviceConnections: many(deviceConnections),
}));

export const subjectsRelations = relations(subjects, ({ one, many }) => ({
  user: one(users, {
    fields: [subjects.userId],
    references: [users.id],
  }),
  files: many(files),
}));

export const filesRelations = relations(files, ({ one, many }) => ({
  user: one(users, {
    fields: [files.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [files.subjectId],
    references: [subjects.id],
  }),
  activityLogs: many(activityLogs),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
  file: one(files, {
    fields: [activityLogs.fileId],
    references: [files.id],
  }),
}));

export const deviceConnectionsRelations = relations(
  deviceConnections,
  ({ one }) => ({
    user: one(users, {
      fields: [deviceConnections.userId],
      references: [users.id],
    }),
  }),
);
