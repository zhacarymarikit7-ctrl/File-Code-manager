export type ThemeMode = 'light' | 'dark' | 'high-contrast';

export interface ThemePreference {
  mode: ThemeMode;
  accent: string;
  fontSize: number;
  customAttachment: string | null;
}

export interface UserProfile {
  id: number;
  uid: string;
  firstName: string;
  middleName: string;
  lastName: string;
  course: string;
  year: string;
  section: string;
  email: string;
  twoFactorEnabled: boolean;
  termsAccepted: boolean;
  themePreference: ThemePreference;
  storageQuotaBytes: number;
  createdAt: string;
}

export interface SubjectItem {
  id: number;
  userId: number;
  subjectCode: string;
  subjectName: string;
  semester: string;
  instructor: string;
  createdAt: string;
}

export type FileCategory = 'code' | 'web' | 'pdf' | 'docx' | 'png';

export interface WorkspaceFile {
  id: number;
  userId: number;
  subjectId: number | null;
  fileName: string;
  fileType: FileCategory;
  language: string;
  mimeType: string;
  storageUrl: string;
  sourceDevice: string;
  fileSize: number;
  shareToken: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogItem {
  id: number;
  userId: number;
  fileId: number | null;
  fileName: string;
  actionType: 'created' | 'edited' | 'shared' | 'deleted' | 'imported' | 'analyzed';
  details: string;
  timestamp: string;
}

export interface DeviceConnection {
  id: number;
  userId: number;
  platform: 'android' | 'windows' | 'macos';
  deviceName: string;
  folderPath: string;
  allowDataFiles: boolean;
  allowNetworkSync: boolean;
  lastSyncedAt: string;
}

export interface StorageStats {
  usedBytes: number;
  quotaBytes: number;
  availableBytes: number;
  usedPercent: number;
  byType: Record<FileCategory, number>;
}

export interface WorkspaceOverview {
  user: UserProfile;
  subjects: SubjectItem[];
  files: WorkspaceFile[];
  activityLogs: ActivityLogItem[];
  devices: DeviceConnection[];
  storage: StorageStats;
}

export interface SavedAccountMeta {
  email: string;
  fullName: string;
  course: string;
  yearSection: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'subjects'
  | 'studio'
  | 'files'
  | 'settings';
