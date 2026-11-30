export type UserRole = 'SCHOOL_ADMIN' | 'TEACHER';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';

export interface UserSummary {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  emailVerified: boolean;
  teacherCode: string | null;
  designation: string | null;
  qualification: string | null;
  address: string | null;
  photoDataUrl: string | null;
  signatureDataUrl: string | null;
}

export interface SchoolSummary {
  id: string;
  name: string;
  slug: string;
  motto: string | null;
  branchName: string | null;
  udiseCode: string | null;
  logoUrl: string | null;
  timezone: string;
  status: 'ACTIVE' | 'SUSPENDED';
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  csrfToken: string;
  user: UserSummary;
  school: SchoolSummary;
  emailVerified: boolean;
}

export interface UserSession {
  id: string;
  createdAt: string;
  lastUsedAt: string | null;
  /** Hashed network fingerprint prefix — never a raw IP address. */
  ipHashPrefix: string | null;
  userAgent: string | null;
  current: boolean;
}

