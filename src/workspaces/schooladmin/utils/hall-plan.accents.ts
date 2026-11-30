export interface ClassAccent {
  label: string;
  fg: string;
  soft: string;
  border: string;
  strong: string;
}

/**
 * Muted, premium class highlights. Deliberately excludes red, rose, pink and
 * coral tones so hall plans stay calm and readable on screen and in print.
 */
const CLASS_ACCENTS: readonly ClassAccent[] = [
  { label: 'teal', fg: '#1F6B73', soft: '#EAF4F5', border: '#B6D8DD', strong: '#175860' },
  { label: 'blue', fg: '#355C8C', soft: '#EAF0F8', border: '#C2D2E6', strong: '#264A75' },
  { label: 'violet', fg: '#6A5385', soft: '#F2EDF7', border: '#D6C9E4', strong: '#523D6B' },
  { label: 'emerald', fg: '#2F6B55', soft: '#E9F2ED', border: '#BED8CA', strong: '#23543F' },
  { label: 'indigo', fg: '#3C4E80', soft: '#ECEFF7', border: '#C6CEE3', strong: '#2B3A66' },
  { label: 'cyan', fg: '#2A6E88', soft: '#E9F3F6', border: '#B6D6E1', strong: '#1F566D' },
  { label: 'moss', fg: '#5F7248', soft: '#F0F3E9', border: '#D3DEC1', strong: '#4A5A37' },
  { label: 'sage', fg: '#6B7F5E', soft: '#F2F5EE', border: '#D5E0C9', strong: '#536646' },
];

export type ClassAccentMap = Map<string, ClassAccent>;

interface AccentSource {
  classId: string;
  className: string;
  classLevel: number;
}

/** Assign accents by class level so the same class keeps the same colour everywhere. */
export function buildClassAccentMap(students: readonly AccentSource[]): ClassAccentMap {
  const unique = new Map<string, AccentSource>();
  for (const student of students) {
    if (!unique.has(student.classId)) unique.set(student.classId, student);
  }

  return new Map(
    [...unique.values()]
      .sort(
        (a, b) =>
          a.classLevel - b.classLevel ||
          a.className.localeCompare(b.className) ||
          a.classId.localeCompare(b.classId),
      )
      .map((item, index) => [item.classId, CLASS_ACCENTS[index % CLASS_ACCENTS.length]!]),
  );
}

/** Stable fallback for classes that are configured but have no active students. */
export function getClassAccent(map: ClassAccentMap, classId: string): ClassAccent {
  const mapped = map.get(classId);
  if (mapped) return mapped;
  let hash = 0;
  for (const char of classId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return CLASS_ACCENTS[hash % CLASS_ACCENTS.length]!;
}
