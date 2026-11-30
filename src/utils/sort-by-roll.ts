/** Sort students by roll number numerically (e.g. 2 before 10); blanks go last. */
export function compareByRollNumber<T extends { rollNumber: string | null }>(a: T, b: T): number {
  const aBlank = a.rollNumber === null || a.rollNumber.trim() === '';
  const bBlank = b.rollNumber === null || b.rollNumber.trim() === '';
  if (aBlank || bBlank) {
    if (aBlank && bBlank) return 0;
    return aBlank ? 1 : -1;
  }
  const aNumber = Number(a.rollNumber);
  const bNumber = Number(b.rollNumber);
  if (Number.isFinite(aNumber) && Number.isFinite(bNumber) && aNumber !== bNumber) {
    return aNumber - bNumber;
  }
  return a.rollNumber!.localeCompare(b.rollNumber!, undefined, { numeric: true });
}
