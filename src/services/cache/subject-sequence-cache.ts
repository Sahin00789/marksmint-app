/**
 * Per-exam, per-class subject order cached in localStorage.
 *
 * Exam subject order is fixed when the exam is configured (compulsory first,
 * optional last, then creation order). Persisting it lets list screens rebuild
 * the same order instantly — including across reloads before the exam detail
 * request finishes — instead of re-deriving it or falling back to name order.
 */
const STORAGE_KEY = 'marksmint:subject-sequences';
const STORAGE_VERSION = 1;
const MAX_AGE_MS = 30 * 24 * 60 * 60_000;
const MAX_ENTRIES = 250;

interface StoredSequence {
  savedAt: number;
  subjects: string[];
}

interface StoredState {
  version: number;
  sequences: Record<string, StoredSequence>;
}

type SubjectLike = { subjectId: string };

let memoryState: StoredState | null = null;

function sequenceKey(examId: string, classId: string): string {
  return `${examId}:${classId}`;
}

function readState(): StoredState {
  if (memoryState) return memoryState;
  if (typeof localStorage === 'undefined') {
    memoryState = { version: STORAGE_VERSION, sequences: {} };
    return memoryState;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryState = { version: STORAGE_VERSION, sequences: {} };
      return memoryState;
    }
    const parsed = JSON.parse(raw) as StoredState;
    memoryState =
      parsed.version === STORAGE_VERSION && typeof parsed.sequences === 'object'
        ? parsed
        : { version: STORAGE_VERSION, sequences: {} };
    return memoryState;
  } catch {
    memoryState = { version: STORAGE_VERSION, sequences: {} };
    return memoryState;
  }
}

function writeState(state: StoredState): void {
  const now = Date.now();
  const entries = Object.entries(state.sequences)
    .filter(([, entry]) => entry && now - entry.savedAt <= MAX_AGE_MS)
    .sort(([, a], [, b]) => b.savedAt - a.savedAt)
    .slice(0, MAX_ENTRIES);
  const pruned: StoredState = { version: STORAGE_VERSION, sequences: Object.fromEntries(entries) };
  memoryState = pruned;
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pruned));
  } catch {
    // Storage may be unavailable or full; the in-memory copy still keeps order.
  }
}

/** Ordered subject IDs for an exam class, or an empty array when not cached. */
export function readSubjectSequence(examId: string, classId: string): string[] {
  if (!examId || !classId) return [];
  const entry = readState().sequences[sequenceKey(examId, classId)];
  if (!entry || Date.now() - entry.savedAt > MAX_AGE_MS) return [];
  return Array.isArray(entry.subjects) ? entry.subjects : [];
}

/** Store the creation-wise subject order for an exam class. */
export function saveSubjectSequence(examId: string, classId: string, subjectIds: string[]): void {
  if (!examId || !classId || subjectIds.length === 0) return;
  const state = readState();
  state.sequences[sequenceKey(examId, classId)] = {
    savedAt: Date.now(),
    subjects: [...new Set(subjectIds.filter(Boolean))],
  };
  writeState(state);
}

/**
 * Save the order of every class in an exam payload. Callers pass the server
 * order, which is already compulsory-first and creation-wise.
 */
export function rememberExamSubjectSequences(exam: {
  id: string;
  classes?: Array<{ classId: string; subjects?: SubjectLike[] }>;
}): void {
  for (const classConfig of exam.classes ?? []) {
    const subjectIds = (classConfig.subjects ?? []).map((subject) => subject.subjectId);
    saveSubjectSequence(exam.id, classConfig.classId, subjectIds);
  }
}

/** Reorder items to the cached sequence; unknown items keep their input order. */
export function orderBySubjectSequence<T>(
  items: readonly T[],
  sequence: readonly string[],
  getSubjectId: (item: T) => string,
): T[] {
  if (sequence.length === 0) return [...items];
  const rank = new Map(sequence.map((subjectId, index) => [subjectId, index]));
  return items
    .map((item, index) => ({
      item,
      index,
      rank: rank.get(getSubjectId(item)) ?? Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.item);
}

/** Order marksheet rows using the cached sequence of their exam/class. */
export function orderMarksheetItems<
  T extends { examId: string; classId: string; subjectId: string },
>(items: readonly T[]): T[] {
  const groups = new Map<string, { examId: string; classId: string; rows: T[] }>();
  const groupOrder: string[] = [];
  for (const item of items) {
    const key = sequenceKey(item.examId, item.classId);
    let group = groups.get(key);
    if (!group) {
      group = { examId: item.examId, classId: item.classId, rows: [] };
      groups.set(key, group);
      groupOrder.push(key);
    }
    group.rows.push(item);
  }
  return groupOrder.flatMap((key) => {
    const group = groups.get(key);
    if (!group) return [];
    return orderBySubjectSequence(
      group.rows,
      readSubjectSequence(group.examId, group.classId),
      (item) => item.subjectId,
    );
  });
}
