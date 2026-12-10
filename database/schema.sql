-- Student Academic & Code Workspace — PostgreSQL Relational Schema
-- Compatible with PostgreSQL 15+ (Cloud SQL, Supabase, RDS, Render Postgres)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL DEFAULT '',
  middle_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  course TEXT NOT NULL DEFAULT 'BS Computer Science',
  year TEXT NOT NULL DEFAULT '1st Year',
  section TEXT NOT NULL DEFAULT 'A',
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  two_factor_secret TEXT,
  terms_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  theme_preference JSONB NOT NULL DEFAULT '{"mode":"light","accent":"#2563eb","fontSize":15,"customAttachment":null}'::jsonb,
  storage_quota_bytes BIGINT NOT NULL DEFAULT 104857600,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  semester TEXT NOT NULL DEFAULT '1st Semester 2026-2027',
  instructor TEXT NOT NULL DEFAULT 'Faculty Staff',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS files (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('code', 'web', 'pdf', 'docx', 'png')),
  language TEXT NOT NULL DEFAULT 'plaintext',
  mime_type TEXT NOT NULL DEFAULT 'text/plain',
  storage_url TEXT NOT NULL,
  encrypted_payload TEXT NOT NULL,
  encryption_iv TEXT NOT NULL,
  source_device TEXT NOT NULL DEFAULT 'Workspace Editor',
  file_size INTEGER NOT NULL DEFAULT 0,
  share_token TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id INTEGER REFERENCES files(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('created', 'edited', 'shared', 'deleted', 'imported', 'analyzed')),
  details TEXT NOT NULL DEFAULT '',
  timestamp TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS device_connections (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'windows', 'macos')),
  device_name TEXT NOT NULL,
  folder_path TEXT NOT NULL,
  allow_data_files BOOLEAN NOT NULL DEFAULT FALSE,
  allow_network_sync BOOLEAN NOT NULL DEFAULT FALSE,
  last_synced_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subjects_user_id ON subjects(user_id);
CREATE INDEX IF NOT EXISTS idx_files_user_id ON files(user_id);
CREATE INDEX IF NOT EXISTS idx_files_subject_id ON files(subject_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_device_connections_user_id ON device_connections(user_id);
