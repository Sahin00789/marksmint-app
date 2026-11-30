import type {
  AdmitCardBundle,
  ExamHallRoom,
  Gender,
} from '../../../types/domain.js';

export interface HallStudent {
  id: string;
  fullName: string;
  classId: string;
  className: string;
  classLevel: number;
  rollNumber: string | null;
  gender: Gender | null;
}

export interface HallBench {
  columnIndex: number;
  benchIndex: number;
  seats: (HallStudent | null)[];
}

export interface AssignedHallRoom {
  room: ExamHallRoom;
  columns: HallBench[][];
  students: HallStudent[];
  capacity: number;
}

export interface HallPlanResult {
  rooms: AssignedHallRoom[];
  unassigned: HallStudent[];
}

export interface HallClassSummary {
  classId: string;
  className: string;
  rollRange: string;
  count: number;
}

export function rollCompare(a: string | null, b: string | null): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function buildHallStudents(bundles: readonly AdmitCardBundle[]): HallStudent[] {
  return bundles.flatMap((bundle) =>
    bundle.students.map((student) => ({
      id: student.id,
      fullName: student.fullName,
      classId: bundle.class.classId,
      className: bundle.class.className,
      classLevel: bundle.class.classLevel,
      rollNumber: student.rollNumber,
      gender: student.gender,
    })),
  );
}

function matchesGender(gender: Gender | null, policy: ExamHallRoom['genderPolicy']): boolean {
  if (policy === 'BOYS') return gender === 'MALE';
  if (policy === 'GIRLS') return gender === 'FEMALE';
  return true;
}

/** Deterministic greedy seating: keep classmates apart on a bench and in neighbouring benches. */
export function assignSeats(
  students: readonly HallStudent[],
  rooms: readonly ExamHallRoom[],
): HallPlanResult {
  let pool = [...students].sort(
    (a, b) =>
      a.classLevel - b.classLevel ||
      a.className.localeCompare(b.className) ||
      rollCompare(a.rollNumber, b.rollNumber) ||
      a.fullName.localeCompare(b.fullName),
  );

  const assigned = new Set<string>();
  const roomAssignments = rooms.map((room): AssignedHallRoom => {
    const eligible = pool.filter(
      (student) =>
        room.allowedClassIds.includes(student.classId) &&
        matchesGender(student.gender, room.genderPolicy),
    );
    const remainingByClass = new Map<string, number>();
    for (const student of eligible) {
      remainingByClass.set(student.classId, (remainingByClass.get(student.classId) ?? 0) + 1);
    }
    const takeStudent = (index: number) => {
      const [student] = eligible.splice(index, 1);
      if (student) {
        remainingByClass.set(
          student.classId,
          Math.max(0, (remainingByClass.get(student.classId) ?? 1) - 1),
        );
      }
      return student;
    };
    const pickStudent = (blocked: ReadonlySet<string>) => {
      let bestIndex = -1;
      let bestRemaining = -1;
      eligible.forEach((student, index) => {
        if (blocked.has(student.classId)) return;
        const remaining = remainingByClass.get(student.classId) ?? 0;
        if (remaining > bestRemaining) {
          bestIndex = index;
          bestRemaining = remaining;
        }
      });
      return bestIndex;
    };
    const columns: HallBench[][] = [];
    // Track the class placed in each seat so the same class is not repeated in
    // the same seat of the bench above or in the adjacent column.
    const seatHistory: (string | null)[][][] = room.columnBenches.map((count) =>
      Array.from({ length: count }, () => Array<string | null>(room.seatsPerBench).fill(null)),
    );
    const rotatePast = (classId: string | null) => {
      if (!classId || eligible.length < 2) return;
      const next = eligible.findIndex((student) => student.classId !== classId);
      if (next > 0) eligible.push(...eligible.splice(0, next));
    };
    const rotateAwayFrom = (blocked: ReadonlySet<string>) => {
      if (eligible.length < 2 || blocked.size === 0) return;
      const next = eligible.findIndex((student) => !blocked.has(student.classId));
      if (next > 0) eligible.push(...eligible.splice(0, next));
    };

    room.columnBenches.forEach((benchCount, columnIndex) => {
      const column: HallBench[] = [];
      for (let benchIndex = 0; benchIndex < benchCount; benchIndex += 1) {
        const verticalSeats = seatHistory[columnIndex]?.[benchIndex - 1];
        const horizontalSeats = seatHistory[columnIndex - 1]?.[benchIndex];
        if (room.avoidSameClassAdjacent) {
          rotateAwayFrom(
            new Set(
              [verticalSeats?.[0], horizontalSeats?.[0]].filter(
                (id): id is string => Boolean(id),
              ),
            ),
          );
        }

        const benchClasses = new Set<string>();
        const seats: (HallStudent | null)[] = Array.from(
          { length: room.seatsPerBench },
          () => null,
        );
        for (let seatIndex = 0; seatIndex < room.seatsPerBench; seatIndex += 1) {
          let choice = 0;
          if (room.avoidSameClassAdjacent) {
            const verticalClass = verticalSeats?.[seatIndex];
            const horizontalClass = horizontalSeats?.[seatIndex];
            const blocked = new Set([...benchClasses]);
            if (verticalClass) blocked.add(verticalClass);
            if (horizontalClass) blocked.add(horizontalClass);
            choice = pickStudent(blocked);
            // Leave this seat open and try the next one before accepting a
            // class that would sit next to the same class.
            if (choice < 0) continue;
          }
          const student = takeStudent(choice);
          if (!student) break;
          seats[seatIndex] = student;
          benchClasses.add(student.classId);
          const historyRow = seatHistory[columnIndex]?.[benchIndex];
          if (historyRow) historyRow[seatIndex] = student.classId;
          assigned.add(student.id);
        }
        column.push({ columnIndex, benchIndex, seats });
        if (room.avoidSameClassAdjacent) rotatePast(seats[0]?.classId ?? null);
      }
      columns.push(column);
    });

    // First pass leaves gaps when only one class remains. Place those students
    // in the least-conflicting open seats, still one per bench where possible.
    if (room.avoidSameClassAdjacent) {
      while (eligible.length > 0) {
        const openSeats = columns.flatMap((column, columnIndex) =>
          column.flatMap((bench, benchIndex) =>
            bench.seats.flatMap((student, seatIndex) =>
              student ? [] : [{ columnIndex, benchIndex, seatIndex }],
            ),
          ),
        );
        if (openSeats.length === 0) break;
        const student = takeStudent(0);
        if (!student) break;

        let bestSeat = openSeats[0]!;
        let bestScore = Number.POSITIVE_INFINITY;
        for (const seat of openSeats) {
          const score =
            (columns[seat.columnIndex]?.[seat.benchIndex]?.seats.some(
              (placed) => placed?.classId === student.classId,
            )
              ? 4
              : 0) +
            (seatHistory[seat.columnIndex]?.[seat.benchIndex - 1]?.[seat.seatIndex] ===
            student.classId
              ? 2
              : 0) +
            (seatHistory[seat.columnIndex - 1]?.[seat.benchIndex]?.[seat.seatIndex] ===
            student.classId
              ? 2
              : 0);
          if (score < bestScore) {
            bestScore = score;
            bestSeat = seat;
          }
        }
        const bench = columns[bestSeat.columnIndex]?.[bestSeat.benchIndex];
        if (bench) bench.seats[bestSeat.seatIndex] = student;
        const historyRow = seatHistory[bestSeat.columnIndex]?.[bestSeat.benchIndex];
        if (historyRow) historyRow[bestSeat.seatIndex] = student.classId;
        assigned.add(student.id);
      }
    }

    const studentsInRoom = columns.flatMap((column) =>
      column.flatMap((bench) =>
        bench.seats.filter((student): student is HallStudent => Boolean(student)),
      ),
    );
    pool = pool.filter((student) => !assigned.has(student.id));
    return {
      room,
      columns,
      students: studentsInRoom,
      capacity: room.columnBenches.reduce((total, count) => total + count, 0) * room.seatsPerBench,
    };
  });

  return { rooms: roomAssignments, unassigned: pool };
}

export function summarizeStudents(students: readonly HallStudent[]): HallClassSummary[] {
  const groups = new Map<string, HallStudent[]>();
  for (const student of students) {
    const group = groups.get(student.classId) ?? [];
    group.push(student);
    groups.set(student.classId, group);
  }

  return [...groups.entries()]
    .map(([classId, students]) => {
      const rolls = students
        .map((student) => student.rollNumber)
        .filter((roll): roll is string => Boolean(roll))
        .sort(rollCompare);
      const className = students[0]?.className ?? classId;
      const rollRange =
        rolls.length === 0
          ? '—'
          : rolls[0] === rolls[rolls.length - 1]
            ? rolls[0]!
            : `${rolls[0]} – ${rolls[rolls.length - 1]}`;
      return { classId, className, rollRange, count: students.length };
    })
    .sort((a, b) => a.className.localeCompare(b.className));
}

export function summarizeRoom(room: AssignedHallRoom): HallClassSummary[] {
  return summarizeStudents(room.students);
}
