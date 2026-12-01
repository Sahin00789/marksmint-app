/**
 * Generates A4 sample PDFs across sparse / medium / dense content counts.
 *
 * Run from the client folder with the server's tsx binary:
 *   node ../server/node_modules/tsx/dist/cli.mjs scripts/generate-sample-pdfs.tsx
 *
 * Output: ../sample-pdfs/ (override with SAMPLE_PDF_OUT=<folder-name>)
 */
import React from 'react';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PUBLIC_ROOT = path.join(ROOT, 'client', 'public');
const OUT = path.join(ROOT, process.env.SAMPLE_PDF_OUT ?? 'sample-pdfs');

// print-fonts.ts reads window.location.origin at import time. Point it at the
// bundled TTF files so @react-pdf can load them from disk in Node.
(globalThis as any).window = {
  location: { origin: PUBLIC_ROOT.replace(/\\/g, '/') },
  devicePixelRatio: 1,
};

// `buildDocumentAssets` converts blobs with the browser FileReader API.
// Node has Blob/Response but no FileReader, so provide the minimal shim.
class NodeFileReader {
  result: string | ArrayBuffer | null = null;
  onload: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  readAsDataURL(blob: Blob): void {
    blob
      .arrayBuffer()
      .then((buffer) => {
        this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString('base64')}`;
        this.onload?.();
      })
      .catch((error) => this.onerror?.(error));
  }
}
(globalThis as any).FileReader = NodeFileReader;

// The browser build fetches local brand assets. In Node there is no HTTP
// origin, so serve anything under the public folder from disk instead.
const nativeFetch = globalThis.fetch.bind(globalThis);
const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ttf': 'font/ttf',
};
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const origin = PUBLIC_ROOT.replace(/\\/g, '/');
  const relativeUrl = url.startsWith('/')
    ? url
    : url.startsWith(origin)
      ? url.slice(origin.length)
      : null;
  if (relativeUrl !== null) {
    const relative = decodeURIComponent(relativeUrl).replace(/^\/+/, '');
    try {
      const bytes = await readFile(path.join(PUBLIC_ROOT, relative));
      return new Response(bytes, {
        status: 200,
        headers: {
          'content-type': CONTENT_TYPES[path.extname(relative).toLowerCase()] ?? 'application/octet-stream',
        },
      });
    } catch {
      // Fall through to the native fetch so missing assets fail normally.
    }
  }
  return nativeFetch(input as RequestInfo, init);
};

// A tiny placeholder QR image for admit-card samples. Real QR generation
// needs a browser canvas; the layout is what these samples demonstrate.
const PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg==';

// Admit-card samples receive assets directly, so load the same brand artwork
// the app fetches at runtime.
const BRAND_MARK_DATA_URL = `data:image/png;base64,${(
  await readFile(path.join(PUBLIC_ROOT, 'branding', 'marksmint-mark.png'))
).toString('base64')}`;
const FULL_BRAND_LOGO_DATA_URL = `data:image/png;base64,${(
  await readFile(path.join(PUBLIC_ROOT, 'branding', 'marksmint-logo-trimmed.png'))
).toString('base64')}`;

const { generateMarksheetPdfBlob } = await import('../src/services/pdf/marksheet-pdf.service.js');
const { buildPublicResultPdfData } = await import('../src/workspaces/publishedresults/data/result-pdf.js');
const { generateNoticeBoardPdfBlob } = await import('../src/services/notice-board-pdf.service.js');
const { AdmitCardDocument } = await import('../src/services/pdf/admit-card-pdf.service.js');
const { Font, pdf } = await import('@react-pdf/renderer');

// The shared motto style selects the InterItalic family with no fontStyle,
// but the app registers that face as italic only. Node's renderer needs a
// normal-style alias too.
Font.register({
  family: 'InterItalic',
  src: `${(globalThis as any).window.location.origin}/fonts/Inter-Italic.ttf`,
});
const SUBJECT_NAMES = [
  'English', 'Hindi', 'Mathematics', 'Science', 'Social Studies',
  'Sanskrit', 'Computer Science', 'Physical Education', 'Art', 'Music',
  'Work Education', 'Health & Wellness', 'Economics', 'Psychology',
  'Business Studies', 'Accountancy', 'History', 'Geography',
];
const EVALUATIONS: Array<'WRITTEN' | 'ORAL'> = ['WRITTEN', 'ORAL'];

type Written = { type: 'WRITTEN' | 'ORAL'; fullMarks: number; obtained: number | null };

function evaluations(count: number): Written[] {
  return EVALUATIONS.slice(0, Math.max(0, Math.min(count, 2))).map((type) => ({
    type,
    fullMarks: 50,
    obtained: 38,
  }));
}

const school = {
  id: 'school-1',
  name: 'Sunrise Public School',
  slug: 'sunrise-public-school',
  motto: 'Learn · Lead · Serve',
  logoUrl: null,
  trustName: 'Sunrise Education Trust',
  affiliatedBoard: 'CBSE',
  registrationNumber: 'REG-2024-0187',
  udiseCode: '1312040055',
  addressLine1: '12, Green Park Extension',
  addressLine2: null,
  city: 'New Delhi',
  district: 'New Delhi',
  block: 'Delhi',
  state: 'Delhi',
  postalCode: '110016',
  country: 'India',
  phone: '+91 11 4567 8900',
  email: 'office@sunrisepublic.edu',
  website: 'sunrisepublic.edu',
  timezone: 'Asia/Kolkata',
  status: 'ACTIVE' as const,
};

const documentSchool = {
  name: school.name,
  motto: school.motto,
  logoUrl: school.logoUrl,
  address: school.addressLine1,
  trustName: school.trustName,
  affiliatedBoard: school.affiliatedBoard,
  registrationNumber: school.registrationNumber,
  udiseCode: school.udiseCode,
  phone: school.phone,
  email: school.email,
  website: school.website,
  slug: school.slug,
};

type SampleMeta = {
  printable: string;
  subjects: number;
  evaluations: number;
  exams: number;
};
const manifest: Array<SampleMeta & { file: string }> = [];

async function writePdf(filename: string, bytes: Buffer, meta: SampleMeta) {
  await writeFile(path.join(OUT, filename), bytes);
  manifest.push({ file: filename, ...meta });
  console.log(`  ${filename}  ${(bytes.length / 1024).toFixed(0)} KB`);
}

/* ------------------------------------------------------------------ */
/* Public result sheet (client-generated via the marksheet renderer)     */
/* ------------------------------------------------------------------ */

const gradeBands = [
  { grade: 'A+', minPercentage: 90, maxPercentage: 100 },
  { grade: 'A', minPercentage: 75, maxPercentage: 89.99 },
  { grade: 'B+', minPercentage: 60, maxPercentage: 74.99 },
  { grade: 'B', minPercentage: 45, maxPercentage: 59.99 },
];

/** Mirrors the ResultSession built by PublicResultLookupPage. */
function buildPublicResultSession(subjectCount: number, evaluationCount: number) {
  const subjects = SUBJECT_NAMES.slice(0, subjectCount).map((name, index) => ({
    name,
    fullMarks: 100,
    obtained: 76 + (index % 5),
    grade: index % 7 === 0 ? 'B+' : 'A',
    status: 'PRESENT',
    includedInAggregate: true,
    evaluations: evaluations(evaluationCount),
  }));
  const obtained = subjects.reduce((sum, subject) => sum + (subject.obtained ?? 0), 0);
  const totalFull = subjectCount * 100;
  const entry = {
    id: 'publication-1',
    type: 'OVERALL' as const,
    title: 'Annual Examination 2025-26',
    academicYearId: 'year-1',
    academicYearName: '2025-26',
    examinationId: 'exam-1',
    classId: 'class-1',
    className: 'Class X',
    publishedAt: '2026-03-18',
    requiresPin: false,
  };

  return {
    school: {
      id: school.id,
      name: school.name,
      slug: school.slug,
      city: school.city,
      activeAcademicYearId: 'year-1',
      activeAcademicYearName: '2025-26',
      info: {
        motto: school.motto,
        branchName: null,
        trustName: school.trustName,
        affiliatedBoard: school.affiliatedBoard,
        registrationNumber: school.registrationNumber,
        udiseCode: school.udiseCode,
        addressLine1: school.addressLine1,
        addressLine2: school.addressLine2,
        city: school.city,
        district: school.district,
        block: school.block,
        state: school.state,
        postalCode: school.postalCode,
        country: school.country,
        phone: school.phone,
        email: school.email,
        website: school.website,
        registeredOn: '2020-04-01',
        logoUrl: school.logoUrl,
      },
      entries: [entry],
    },
    entry,
    result: {
      notice: null,
      type: 'OVERALL',
      examination: { name: entry.title },
      academicYearName: entry.academicYearName,
      className: entry.className,
      gradeBands,
      studentName: 'Aarav Sharma',
      rollNumber: '01',
      totalObtained: obtained,
      totalFull,
      percentage: Number(((obtained / totalFull) * 100).toFixed(2)),
      grade: 'A',
      resultStatus: 'PASS',
      rank: 3,
      promotionStatus: null,
      evaluationTypes: EVALUATIONS.slice(0, evaluationCount),
      subjects,
      version: 1,
      publishedAt: entry.publishedAt,
    },
    student: {
      fullName: 'Aarav Sharma',
      rollNumber: '01',
      dateOfBirth: '2011-04-18',
      guardianName: 'Rajesh Sharma',
      address: '12, Green Park Extension, New Delhi',
    },
    downloadExpiresAt: '2026-03-18T10:00:00.000Z',
  } as any;
}

/* ------------------------------------------------------------------ */
/* Marksheet                                                            */
/* ------------------------------------------------------------------ */

function buildMarksheet(subjectCount: number, evaluationCount: number, examCount: number) {
  const names = SUBJECT_NAMES.slice(0, subjectCount);
  const rows = Array.from({ length: examCount }, (_, examIndex) => ({
    studentId: 'student-1',
    studentName: 'Aarav Sharma',
    rollNumber: '01',
    status: 'COMPLETE' as const,
    missingSubjectIds: [],
    result: {
      subjects: names.map((name, index) => ({
        subjectId: `subject-${index + 1}`,
        name,
        fullMarks: 100,
        obtained: 74 + ((index + examIndex) % 8),
        percentage: 74 + ((index + examIndex) % 8),
        grade: 'A',
        gradePoint: 8,
        outcome: 'PASS' as const,
        includedInAggregate: true,
        evaluations: evaluations(evaluationCount),
        components: [],
      })),
      totalFull: subjectCount * 100,
      totalObtained: subjectCount * 78,
      percentage: 78,
      percentageRaw: 78,
      grade: 'A',
      gradePoint: 8,
      resultStatus: 'PASS' as const,
      includedSubjects: subjectCount,
      absentSubjects: 0,
      exemptedSubjects: 0,
      policyVersion: 1,
    },
  }));
  const exams = rows.map((row, index) => ({
    examId: `exam-${index + 1}`,
    examName: examCount === 1 ? 'Annual Examination' : `Term ${index + 1} Examination`,
    status: 'COMPLETE' as const,
    row: row as any,
    missingSubjects: [],
  }));
  const totalFull = subjectCount * 100 * examCount;
  const totalObtained = Math.round(totalFull * 0.78);
  return {
    school: documentSchool,
    scope: (examCount === 1 ? 'EXAM' : 'OVERALL') as 'EXAM' | 'OVERALL',
    sheetTitle: examCount === 1 ? 'Academic Marksheet' : 'Consolidated Marksheet',
    academicYear: '2025-26',
    coScholastic: [
      { name: 'Discipline', grade: 'A' },
      { name: 'Conduct', grade: 'A' },
      { name: 'Attendance', grade: 'A+' },
      { name: 'Co-curricular', grade: 'B+' },
      { name: 'Work Experience', grade: 'A' },
    ],
    publishedDate: '2026-03-18',
    showSignatures: true,
    gradeBands: [
      { grade: 'A+', minPercentage: 90, maxPercentage: 100 },
      { grade: 'A', minPercentage: 75, maxPercentage: 89.99 },
      { grade: 'B+', minPercentage: 60, maxPercentage: 74.99 },
      { grade: 'B', minPercentage: 45, maxPercentage: 59.99 },
    ],
    sheet: {
      studentId: 'student-1',
      studentName: 'Aarav Sharma',
      rollNumber: '01',
      className: 'Class X',
      dateOfBirth: '2011-04-18',
      guardianName: 'Rajesh Sharma',
      address: '12, Green Park Extension, New Delhi',
      photoUrl: null,
      status: 'COMPLETE' as const,
      outcome: 'PASS' as const,
      exams,
      totalFull,
      totalObtained,
      percentage: 78,
      grade: 'A',
      rank: 3,
      missingSubjects: [],
    },
  } as any;
}

/* ------------------------------------------------------------------ */
/* Notice board                                                         */
/* ------------------------------------------------------------------ */

function buildNoticeBoard(subjectCount: number, studentCount: number) {
  const subjects = SUBJECT_NAMES.slice(0, subjectCount).map((name, index) => ({
    id: `subject-${index + 1}`,
    name,
    code: `S${String(index + 1).padStart(2, '0')}`,
  }));
  const rows = Array.from({ length: studentCount }, (_, index) => {
    const subjectMarks: Record<string, any> = {};
    subjects.forEach((subject, subjectIndex) => {
      const obtained = 68 + ((index + subjectIndex) % 19);
      subjectMarks[subject.id] = {
        obtained,
        grade: obtained >= 80 ? 'A' : 'B+',
        outcome: 'PRESENT',
        includedInAggregate: true,
      };
    });
    const total = subjects.reduce((sum, subject) => sum + subjectMarks[subject.id].obtained, 0);
    return {
      studentId: `student-${index + 1}`,
      studentName: `Student ${index + 1} Sharma`,
      rollNumber: String(index + 1).padStart(2, '0'),
      subjects: subjectMarks,
      totalObtained: total,
      totalFull: subjectCount * 100,
      percentage: Number(((total / (subjectCount * 100)) * 100).toFixed(2)),
      grade: 'A',
      resultStatus: 'PASS',
      rank: index + 1,
    };
  });
  return {
    school,
    examinationName: 'Annual Examination 2025-26',
    academicYearName: '2025-26',
    className: 'Class X',
    publishedDate: '2026-03-18',
    publicationVersion: 1,
    tabulation: {
      versionId: 'snapshot-1',
      version: 1,
      subjects,
      rows,
    },
  } as any;
}

/* ------------------------------------------------------------------ */
/* Admit card                                                           */
/* ------------------------------------------------------------------ */

function buildAdmitCard(subjectCount: number, evaluationCount: number) {
  const schedule = SUBJECT_NAMES.slice(0, subjectCount).flatMap((name, subjectIndex) =>
    EVALUATIONS.slice(0, Math.max(1, evaluationCount)).map((type, evalIndex) => ({
      id: `schedule-${subjectIndex}-${evalIndex}`,
      subjectId: `subject-${subjectIndex + 1}`,
      isOptional: false,
      countInAggregate: true,
      subjectName: name,
      subjectCode: `S${String(subjectIndex + 1).padStart(2, '0')}`,
      evaluationType: type,
      fullMarks: 50,
      status: 'APPROVED',
      schedule: {
        examDate: `2026-03-${String(10 + subjectIndex).padStart(2, '0')}`,
        startTime: evalIndex === 0 ? '09:00' : '11:30',
        endTime: evalIndex === 0 ? '11:00' : '13:00',
      },
    })),
  );
  return {
    bundle: {
      examination: {
        id: 'exam-1',
        name: 'Annual Examination 2025-26',
        status: 'APPROVED',
        startDate: '2026-03-10',
        endDate: '2026-03-28',
      },
      academicYear: { id: 'year-1', name: '2025-26' },
      school: {
        id: school.id,
        name: school.name,
        motto: school.motto,
        branchName: null,
        logoKey: null,
        address: school.addressLine1,
        trustName: school.trustName,
        registrationNumber: school.registrationNumber,
        udiseCode: school.udiseCode,
      },
      class: { classId: 'class-1', className: 'Class X', classLevel: 10 },
      schedule,
      students: [
        {
          id: 'student-1',
          fullName: 'Aarav Sharma',
          gender: 'MALE',
          rollNumber: '01',
          dateOfBirth: '2011-04-18',
          guardianName: 'Rajesh Sharma',
          address: '12, Green Park Extension, New Delhi',
          photoDataUrl: null,
          signatureDataUrl: null,
          optedInSubjectIds: [],
        },
      ],
      issuedBy: {
        fullName: 'Meera Verma',
        designation: 'Principal',
        photoDataUrl: null,
        signatureDataUrl: null,
      },
      generatedAt: '2026-03-05T09:00:00.000Z',
    },
    student: {
      id: 'student-1',
      fullName: 'Aarav Sharma',
      gender: 'MALE',
      rollNumber: '01',
      dateOfBirth: '2011-04-18',
      guardianName: 'Rajesh Sharma',
      address: '12, Green Park Extension, New Delhi',
      photoDataUrl: null,
      signatureDataUrl: null,
      optedInSubjectIds: [],
    },
  } as any;
}

/* ------------------------------------------------------------------ */

async function blobToBuffer(blob: Blob): Promise<Buffer> {
  return Buffer.from(await blob.arrayBuffer());
}

async function main() {
  await mkdir(OUT, { recursive: true });
  console.log(`Writing samples to ${OUT}`);

  console.log('Public result PDF (client marksheet renderer)');
  for (const [subjects, evals] of [[2, 1], [4, 2], [7, 2], [12, 2], [16, 3]]) {
    const blob = await generateMarksheetPdfBlob(
      buildPublicResultPdfData(buildPublicResultSession(subjects, evals)),
    );
    await writePdf(
      `public-result-s${subjects}-e${evals}.pdf`,
      await blobToBuffer(blob),
      { printable: 'public-result', subjects, evaluations: evals, exams: 1 },
    );
  }

  console.log('Marksheet PDF');
  for (const [subjects, evals, exams] of [[2, 1, 1], [3, 2, 1], [5, 2, 2], [9, 2, 3], [14, 2, 4]]) {
    const blob = await generateMarksheetPdfBlob(buildMarksheet(subjects, evals, exams));
    await writePdf(
      `marksheet-s${subjects}-e${evals}-x${exams}.pdf`,
      await blobToBuffer(blob),
      { printable: 'marksheet', subjects, evaluations: evals, exams },
    );
  }

  console.log('Notice board PDF');
  for (const [subjects, students] of [[2, 6], [4, 8], [7, 10], [12, 12]]) {
    const blob = await generateNoticeBoardPdfBlob(buildNoticeBoard(subjects, students));
    await writePdf(
      `notice-board-s${subjects}-r${students}.pdf`,
      await blobToBuffer(blob),
      { printable: 'notice-board', subjects, evaluations: 0, exams: 1 },
    );
  }

  console.log('Admit card PDF');
  for (const [subjects, evals] of [[2, 1], [3, 2], [6, 2], [12, 2]]) {
    const blob = await pdf(
      <AdmitCardDocument
        data={buildAdmitCard(subjects, evals)}
        assets={{
          qrDataUrl: PNG_DATA_URL,
          brandLogoDataUrl: BRAND_MARK_DATA_URL,
          fullBrandLogoDataUrl: FULL_BRAND_LOGO_DATA_URL,
        }}
      />,
    ).toBlob();
    await writePdf(
      `admit-card-s${subjects}-e${evals}.pdf`,
      await blobToBuffer(blob),
      { printable: 'admit-card', subjects, evaluations: evals, exams: 1 },
    );
  }

  await writeFile(
    path.join(OUT, 'manifest.json'),
    `${JSON.stringify({ generatedAt: new Date().toISOString(), samples: manifest }, null, 2)}\n`,
  );
  console.log(`Done: ${manifest.length} PDFs`);
}

await main();
