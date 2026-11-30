import type {
  PublicDirectory,
  PublicSchoolEntry,
  PublicSchoolInfo,
} from '../../../types/results.js';

export type PublishedResultType = 'EXAM' | 'OVERALL';

export interface PublishedEntry {
  id: string;
  type: PublishedResultType;
  title: string;
  academicYearId: string;
  academicYearName: string;
  examinationId?: string;
  classId: string;
  className: string;
  publishedAt: string | null;
  requiresPin: boolean;
}

export interface PublicSchool {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  activeAcademicYearId: string | null;
  activeAcademicYearName: string | null;
  info?: PublicSchoolInfo;
  entries: PublishedEntry[];
}

export interface PublishedAcademicYear {
  id: string;
  name: string;
  isActive: boolean;
}

export interface PublishedEntryGroup {
  key: string;
  type: PublishedResultType;
  title: string;
  examinationId?: string;
  academicYearId: string;
  academicYearName: string;
  entries: PublishedEntry[];
}

/**
 * Adapts the public directory API into the flat, per-class entry list the
 * portal renders. Only published (and non-stale) publications reach here.
 */
export function toPublicSchools(directory: PublicDirectory): PublicSchool[] {
  return directory.schools.map((school: PublicSchoolEntry) => ({
    id: school.id,
    name: school.name,
    slug: school.slug,
    city: school.city,
    activeAcademicYearId: school.activeAcademicYearId,
    activeAcademicYearName: school.activeAcademicYearName,
    info: school.info,
    entries: [
      ...school.examResults.map((entry) => ({
        id: `exam:${entry.examinationId}:${entry.academicYearId}:${entry.classId}`,
        type: 'EXAM' as const,
        title: entry.examinationName,
        academicYearId: entry.academicYearId,
        academicYearName: entry.academicYearName,
        examinationId: entry.examinationId,
        classId: entry.classId,
        className: entry.className,
        publishedAt: entry.publishedAt,
        requiresPin: entry.requiresPin,
      })),
      ...school.overallResults.map((entry) => ({
        id: `overall:${entry.academicYearId}:${entry.classId}`,
        type: 'OVERALL' as const,
        title: 'Annual Consolidated Result',
        academicYearId: entry.academicYearId,
        academicYearName: entry.academicYearName,
        classId: entry.classId,
        className: entry.className,
        publishedAt: entry.publishedAt,
        requiresPin: entry.requiresPin,
      })),
    ],
  }));
}

export function findSchoolBySlug(
  schools: PublicSchool[],
  slug: string | undefined,
): PublicSchool | undefined {
  if (!slug) return undefined;
  return schools.find((school) => school.slug === slug);
}

/** Distinct years that actually have published results, in directory order. */
export function listPublishedAcademicYears(school: PublicSchool): PublishedAcademicYear[] {
  const years = new Map<string, PublishedAcademicYear>();
  for (const entry of school.entries) {
    if (years.has(entry.academicYearId)) continue;
    years.set(entry.academicYearId, {
      id: entry.academicYearId,
      name: entry.academicYearName,
      isActive: entry.academicYearId === school.activeAcademicYearId,
    });
  }
  return Array.from(years.values());
}

/**
 * Groups per-class publications into exam-wise (or overall academic-year-wise)
 * cards, preserving the directory order.
 */
export function groupPublishedEntries(entries: PublishedEntry[]): PublishedEntryGroup[] {
  const groups = new Map<string, PublishedEntryGroup>();

  for (const entry of entries) {
    const key =
      entry.type === 'EXAM'
        ? `EXAM:${entry.examinationId ?? entry.title}:${entry.academicYearId}`
        : `OVERALL:${entry.academicYearId}`;

    const existing = groups.get(key);
    if (existing) {
      existing.entries.push(entry);
      continue;
    }

    groups.set(key, {
      key,
      type: entry.type,
      title: entry.title,
      examinationId: entry.examinationId,
      academicYearId: entry.academicYearId,
      academicYearName: entry.academicYearName,
      entries: [entry],
    });
  }

  return Array.from(groups.values());
}

/** Exam/overall-level link — the class is chosen on the lookup form. */
export function publishedGroupPath(school: PublicSchool, group: PublishedEntryGroup): string {
  const params = new URLSearchParams({
    year: group.academicYearId,
    type: group.type,
  });
  if (group.examinationId) params.set('exam', group.examinationId);
  return `/publishedresults/${school.slug}?${params.toString()}`;
}

export function formatPublishedDate(value: string | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}
