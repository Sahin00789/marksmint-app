export interface SubjectSequenceItem {
  id: string;
  name?: string;
  code?: string | null;
  isOptional?: boolean;
  displayOrder?: number;
}

const PREFIX = 'marksmint:subject-seq:v1';

function key(parts: Array<string | null | undefined>): string | null {
  const clean = parts.map((part) => (typeof part === 'string' ? part.trim() : ''));
  if (clean.some((part) => !part)) return null;
  return [PREFIX, ...clean].join(':');
}

function safeGet(storageKey: string): SubjectSequenceItem[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const items: SubjectSequenceItem[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const id = typeof row.id === 'string' ? row.id : '';
      if (!id) continue;
      items.push({
        id,
        name: typeof row.name === 'string' ? row.name : undefined,
        code: typeof row.code === 'string' ? row.code : null,
        isOptional: row.isOptional === true,
        displayOrder:
          typeof row.displayOrder === 'number' && Number.isFinite(row.displayOrder)
            ? row.displayOrder
            : undefined,
      });
    }
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

function safeSet(storageKey: string, items: SubjectSequenceItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // Ignore quota/privacy errors; caching is best-effort.
  }
}

/** Cache subject order per exam+class (creation/config order as provided by server). */
export function cacheExamSubjectSequence(
  scope: { schoolId?: string | null; examinationId?: string | null; classId?: string | null },
  subjects: SubjectSequenceItem[],
): void {
  const storageKey = key([scope.schoolId, scope.examinationId, scope.classId]);
  if (!storageKey || subjects.length === 0) return;
  safeSet(
    storageKey,
    subjects.map((subject, index) => ({
      id: subject.id,
      name: subject.name,
      code: subject.code ?? null,
      isOptional: subject.isOptional === true,
      displayOrder:
        typeof subject.displayOrder === 'number' && Number.isFinite(subject.displayOrder)
          ? subject.displayOrder
          : index,
    })),
  );
}

export function getCachedExamSubjectSequence(scope: {
  schoolId?: string | null;
  examinationId?: string | null;
  classId?: string | null;
}): SubjectSequenceItem[] | null {
  const storageKey = key([scope.schoolId, scope.examinationId, scope.classId]);
  if (!storageKey) return null;
  return safeGet(storageKey);
}

/** Apply cached order to a subject list (stable for known IDs; unknown IDs keep relative order at end). */
export function orderSubjectsByCachedSequence<T extends { id: string }>(
  subjects: T[],
  scope: { schoolId?: string | null; examinationId?: string | null; classId?: string | null },
): T[] {
  const cached = getCachedExamSubjectSequence(scope);
  if (!cached || cached.length === 0 || subjects.length <= 1) return subjects;
  const index = new Map(cached.map((item, i) => [item.id, i]));
  return [...subjects].sort((a, b) => {
    const ai = index.get(a.id);
    const bi = index.get(b.id);
    if (ai === undefined && bi === undefined) return 0;
    if (ai === undefined) return 1;
    if (bi === undefined) return -1;
    return ai - bi;
  });
}
