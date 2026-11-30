import type { PublicLookupInput, PublicLookupResponse } from '../../../types/results.js';
import type { PublicSchool, PublishedEntry } from './directory.js';

export interface ResultSession {
  school: PublicSchool;
  entry: PublishedEntry;
  result: PublicLookupResponse['result'];
  student: PublicLookupResponse['student'];
  lookupInput?: PublicLookupInput;
  downloadExpiresAt?: string;
}

const STORAGE_KEY = 'marksmint:published-result';

export function saveResultSession(session: ResultSession): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Session storage can be unavailable in private modes; navigation state still works.
  }
}

export function readResultSession(): ResultSession | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ResultSession;
  } catch {
    return null;
  }
}

export function clearResultSession(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}
