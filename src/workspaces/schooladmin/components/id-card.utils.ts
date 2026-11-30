import type { SchoolClass, StudentListItem } from '../../../types/domain.js';

type ClassLike = Pick<SchoolClass, 'name' | 'level'>;

/**
 * Classes are ordered by their configured level (so LKG/UKG stay first when
 * levels are set) and then alphabetically/numerically as a fallback.
 */
export function sortClassNames(
  names: Iterable<string | null | undefined>,
  classes: readonly ClassLike[] = [],
): string[] {
  const unique = Array.from(
    new Set(
      Array.from(names)
        .map((name) => name?.trim())
        .filter((name): name is string => Boolean(name)),
    ),
  );

  const levelByName = new Map(classes.map((item) => [item.name, item.level]));
  return unique.sort((a, b) => {
    const levelA = levelByName.get(a) ?? Number.MAX_SAFE_INTEGER;
    const levelB = levelByName.get(b) ?? Number.MAX_SAFE_INTEGER;
    if (levelA !== levelB) return levelA - levelB;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  });
}

export function sortIdCardStudents(
  students: readonly StudentListItem[],
  classes: readonly ClassLike[] = [],
): StudentListItem[] {
  const classOrder = new Map(
    sortClassNames(
      students.map((student) => student.className),
      classes,
    ).map((name, index) => [name, index]),
  );

  return [...students].sort((a, b) => {
    const orderA = classOrder.get(a.className ?? '') ?? Number.MAX_SAFE_INTEGER;
    const orderB = classOrder.get(b.className ?? '') ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;

    const rollA = (a.rollNumber ?? '').trim();
    const rollB = (b.rollNumber ?? '').trim();
    if (!rollA && rollB) return 1;
    if (rollA && !rollB) return -1;
    return rollA.localeCompare(rollB, undefined, { numeric: true, sensitivity: 'base' });
  });
}

export function studentInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'ST'
  );
}
