/**
 * The single source of truth for the printable marksheet.
 *
 * One @react-pdf/renderer component tree drives the preview, the print
 * action and the download. Pages are always A4 portrait. Only published
 * snapshot data (already shaped by buildStudentMarksheets) is consumed here;
 * no marks, percentages, grades or ranks are recalculated.
 */

import { Document, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ResultPreviewRow } from '../../types/domain.js';
import type { MarksheetScope, StudentMarksheet } from '../../types/marksheets.js';
import { PRINT_THEMES } from '../../constants/print-themes.js';
import { pdfBlobToPageDataUrls } from './pdf-page-images.js';
import { PDF_FONT_BOLD } from './print-fonts.js';
import { chromeScale, densityScale, layoutScale } from './print-density.js';
import {
  BULK_ASSET_PERCENT,
  SINGLE_DOC_ASSET_PERCENT,
  mapWithConcurrency,
  scalePercent,
  yieldToUi,
  type PdfProgressCallback,
} from './pdf-progress.js';
import { formatDocumentDate } from './pdf-shared.js';
import {
  BrandHeader,
  ColorLegendNote,
  FooterBand,
  InfoGrid,
  MetricStrip,
  SectionTitle,
  SignatureRow,
  SUBJECT_TONES,
  TitleBand,
  buildDocumentAssets,
  clip,
  dash,
  docStyles,
  downloadPdfBlob,
  optionalBadge,
  pdfSafeName,
  pdfScale,
  presentBadges,
  scalePdfStyle,
  printPdfBlob,
  type DocumentAssets,
  type DocumentSchool,
} from './pdf-shared.js';

export interface MarksheetPdfData {
  school: DocumentSchool;
  sheet: StudentMarksheet;
  scope: MarksheetScope;
  sheetTitle: string;
  academicYear: string;
  coScholastic: Array<{ name: string; grade: string }>;
  publishedDate?: string | null;
  showSignatures?: boolean;
  gradeBands?: Array<{ grade: string; minPercentage: number; maxPercentage: number }>;
}

/** Printable marksheets use the midnight-cobalt palette (never red or pink). */
const THEME = PRINT_THEMES.marksheet;
const ACCENT = THEME.primary;
const SOFT = THEME.soft;

const outcomeMeta: Record<
  StudentMarksheet['outcome'],
  { label: string; color: string; soft: string }
> = {
  PASS: { label: 'PASS', color: '#15803D', soft: '#DCFCE7' },
  // Red/rose is reserved for nothing in printables; amber still signals attention.
  FAIL: { label: 'FAIL', color: '#92400E', soft: '#FEF3C7' },
  INCOMPLETE: { label: 'PROVISIONAL', color: '#1D4ED8', soft: '#EFF6FF' },
};

function percentageText(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${value.toFixed(2)}%`;
}

function compactNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

function qrPayload(data: MarksheetPdfData): string {
  const branch = data.school.branchName?.trim();
  return [
    data.school.name,
    branch || null,
    data.academicYear,
    data.sheet.className,
    data.sheet.rollNumber,
    data.sheet.studentName,
    data.sheetTitle,
    `${data.sheet.percentage.toFixed(2)}%`,
  ]
    .filter((value) => value !== null && value !== undefined && String(value).trim() !== '')
    .join(' | ');
}

function assetsFor(data: MarksheetPdfData, onProgress?: PdfProgressCallback): Promise<DocumentAssets> {
  return buildDocumentAssets(
    {
      logoUrl: data.school.logoUrl,
      photoUrl: data.sheet.photoUrl,
      qrPayload: qrPayload(data),
      qrColor: ACCENT,
      qrCornerColor: THEME.qrCorner,
    },
    onProgress,
  );
}

type SubjectRow = NonNullable<ResultPreviewRow['result']>['subjects'][number];
type EvaluationType = SubjectRow['evaluations'][number]['type'];

const EVALUATION_LABELS: Record<EvaluationType, string> = {
  WRITTEN: 'Written',
  ORAL: 'Oral',
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  INTERNAL: 'Internal',
  TOTAL: 'Total',
  OTHER: 'Other',
};

const EVALUATION_ORDER: EvaluationType[] = [
  'WRITTEN',
  'ORAL',
  'THEORY',
  'PRACTICAL',
  'INTERNAL',
  'TOTAL',
  'OTHER',
];

function compareEvaluations(a: EvaluationType, b: EvaluationType): number {
  return EVALUATION_ORDER.indexOf(a) - EVALUATION_ORDER.indexOf(b);
}

/** Old snapshots lack an explicit type; recover it from the component name. */
function evaluationTypeOf(subject: SubjectRow | undefined): EvaluationType {
  const component = subject?.components[0];
  if (!component) return 'OTHER';
  if (component.type && component.type !== 'OTHER') return component.type;
  const name = component.name.toLowerCase();
  if (name.includes('writ')) return 'WRITTEN';
  if (name.includes('oral')) return 'ORAL';
  if (name.includes('pract')) return 'PRACTICAL';
  if (name.includes('theory')) return 'THEORY';
  if (name.includes('intern')) return 'INTERNAL';
  return 'OTHER';
}

function evaluationsOf(subject: SubjectRow | undefined): SubjectRow['evaluations'] {
  if (!subject) return [];
  if (Array.isArray(subject.evaluations) && subject.evaluations.length > 0) {
    return subject.evaluations;
  }
  const grouped = new Map<EvaluationType, { full: number; obtained: number | null }>();
  for (const component of subject.components) {
    const type = component.type && component.type !== 'OTHER'
      ? component.type
      : EVALUATION_ORDER.find((candidate) => evaluationTypeOf({ ...subject, components: [component] }) === candidate) ??
        'OTHER';
    const current = grouped.get(type) ?? { full: 0, obtained: 0 };
    current.full += Number(component.maxMarks);
    if (component.obtained !== null) current.obtained = (current.obtained ?? 0) + Number(component.obtained);
    grouped.set(type, current);
  }
  return [...grouped.entries()]
    .map(([type, value]) => ({ type, fullMarks: value.full, obtained: value.obtained }))
    .sort((a, b) => compareEvaluations(a.type, b.type));
}

/**
 * Split a name such as "First Summative Evaluation" into its leading word
 * ("First") and the shared remainder ("Summative Evaluation").
 */
function examNameParts(name: string): { lead: string; rest: string } {
  const words = name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  if (words.length === 0) return { lead: '', rest: '' };
  if (words.length === 1) return { lead: words[0], rest: '' };
  return { lead: words[0], rest: words.slice(1).join(' ') };
}

function MarksheetPage({ data, assets }: { data: MarksheetPdfData; assets: DocumentAssets }) {
  const { sheet } = data;
  const outcome = outcomeMeta[sheet.outcome];
  const exams = sheet.exams;
  const singleExam = exams.length <= 1;
  const allSubjects = exams.flatMap((exam) => exam.row?.result?.subjects ?? []);
  const subjectMetaByName = new Map<string, (typeof allSubjects)[number]>();
  for (const subject of allSubjects) {
    if (!subjectMetaByName.has(subject.name)) subjectMetaByName.set(subject.name, subject);
  }
  const subjectRank = (name: string) => {
    if (!subjectMetaByName.get(name)?.isOptional) return 0;
    return allSubjects.some((subject) => subject.name === name && subject.includedInAggregate)
      ? 1
      : 2;
  };
  const subjectNames = [...subjectMetaByName.keys()].sort(
    (a, b) => subjectRank(a) - subjectRank(b) || a.localeCompare(b),
  );
  const findSubject = (examId: string, name: string) =>
    (exams.find((exam) => exam.examId === examId)?.row?.result?.subjects ?? []).find(
      (subject) => subject.name === name,
    );

  // A4 width minus the page's horizontal padding (595.28 - 2 * 26).
  // Overall sheets can carry four exams, so the subject/total columns shrink
  // as exam count grows while every exam keeps room for evaluation subcolumns.
  const CONTENT_WIDTH = 543;
  const gradeWidth = exams.length >= 4 ? 36 : 40;
  const totalWidth = exams.length >= 4 ? 46 : 56;
  const percentageWidth = exams.length >= 4 ? 40 : 46;
  let subjectWidth = singleExam ? 138 : exams.length >= 4 ? 90 : 122;
  let examsWidth =
    CONTENT_WIDTH - subjectWidth - gradeWidth - totalWidth - percentageWidth;
  let examGroupWidth = exams.length > 0 ? examsWidth / exams.length : examsWidth;
  const nameParts = exams.map((exam) => examNameParts(exam.examName));
  const sharedTail =
    nameParts.length > 0 && nameParts.every(({ rest }) => rest.length > 0)
      ? nameParts[0].rest.toUpperCase()
      : '';
  const splitExamNames =
    sharedTail.length > 0 && nameParts.every(({ rest }) => rest.toUpperCase() === sharedTail);
  const leadLimit = Math.max(6, Math.floor(examGroupWidth / 5.5));
  const restLimit = Math.max(8, Math.floor(examGroupWidth / 2.8));
  const nameLimit = Math.max(8, Math.floor(examGroupWidth / 3));

  const examGroups = exams.map((exam, index) => {
    const types = new Set<EvaluationType>();
    for (const subject of exam.row?.result?.subjects ?? []) {
      for (const evaluation of evaluationsOf(subject)) types.add(evaluation.type);
    }
    const evaluations = [...types].sort(compareEvaluations);
    const parts = nameParts[index];
    return {
      examId: exam.examId,
      name: clip(exam.examName.toUpperCase(), nameLimit),
      lead: splitExamNames ? clip(parts.lead.toUpperCase(), leadLimit) : '',
      rest: splitExamNames ? clip(parts.rest.toUpperCase(), restLimit) : '',
      evaluations: evaluations.length > 0 ? evaluations : (['OTHER'] as EvaluationType[]),
    };
  });

  // When every exam has only WRITTEN evaluation, the label and FM/OM sub-columns
  // add no information — show a single mark column per exam instead.
  const singleWrittenOnly =
    data.scope === 'OVERALL' &&
    examGroups.length > 0 &&
    examGroups.every((group) => group.evaluations.length === 1 && group.evaluations[0] === 'WRITTEN');

  // Short records (few subjects / evaluations / exams) get larger type and
  // roomier rows so the A4 sheet is used well instead of leaving large gaps.
  const evaluationColumns = examGroups.reduce((sum, group) => sum + group.evaluations.length, 0);
  const contentUnits = subjectNames.length + exams.length + evaluationColumns;
  const contentScale = densityScale(contentUnits);
  // Fonts stay near base size. Sparse sheets are filled by changing the table
  // layout — taller rows and a wider subject column — not by inflating type.
  const scale = chromeScale(contentScale);
  const rowScale = layoutScale(contentScale, subjectNames.length, 8);
  // Sparse sheets have no need for narrow columns: give the subject name more
  // of the page and let each examination keep the remaining width.
  if (contentScale > 1) {
    subjectWidth = Math.round(subjectWidth * Math.min(1.25, contentScale));
    examsWidth = CONTENT_WIDTH - subjectWidth - gradeWidth - totalWidth - percentageWidth;
    examGroupWidth = exams.length > 0 ? examsWidth / exams.length : examsWidth;
  }

  // Co-scholastic rows stay compact as the activity count grows: more items
  // wrap onto additional lines while type and padding scale down together.
  const coCount = data.coScholastic.length;
  // Keep each activity label + grade on one line. Very dense lists wrap onto
  // more rows instead of squeezing columns until names break mid-word.
  const coColumns =
    coCount <= 5 ? Math.max(1, coCount) : coCount <= 12 ? 3 : 2;
  const coScale =
    coCount <= 3 ? 1 : coCount <= 5 ? 0.92 : coCount <= 8 ? 0.84 : coCount <= 12 ? 0.76 : 0.68;
  const coGap = pdfScale(4, coScale);
  const coItemWidth = (CONTENT_WIDTH - coGap * (coColumns - 1)) / coColumns;

  const s = useMemo(
    () => ({
      ...styles,
      photoHolder: scalePdfStyle(styles.photoHolder, scale, ['width', 'height', 'marginRight']),
      photo: scalePdfStyle(styles.photo, scale, ['width', 'height']),
      photoInitial: scalePdfStyle(styles.photoInitial, scale, ['fontSize']),
      photoTag: scalePdfStyle(styles.photoTag, scale, ['paddingHorizontal', 'paddingVertical']),
      photoTagText: scalePdfStyle(styles.photoTagText, scale, ['fontSize']),
      table: scalePdfStyle(styles.table, scale, ['borderRadius']),
      headerRow: scalePdfStyle(styles.headerRow, scale, [
        'borderTopLeftRadius',
        'borderTopRightRadius',
      ]),
      totalRow: scalePdfStyle(styles.totalRow, scale, [
        'borderBottomLeftRadius',
        'borderBottomRightRadius',
      ]),
      groupHeader: scalePdfStyle(styles.groupHeader, scale, [
        'fontSize',
        'paddingVertical',
        'paddingHorizontal',
      ]),
      examHeaderGroup: scalePdfStyle(styles.examHeaderGroup, scale, [
        'paddingVertical',
        'paddingHorizontal',
      ]),
      examHeader: scalePdfStyle(styles.examHeader, scale, ['fontSize']),
      examHeaderLead: scalePdfStyle(styles.examHeaderLead, scale, ['fontSize']),
      examHeaderRest: scalePdfStyle(styles.examHeaderRest, scale, ['fontSize', 'marginTop']),
      subHeaderCell: scalePdfStyle(styles.subHeaderCell, scale, ['fontSize', 'paddingVertical']),
      microHeader: scalePdfStyle(styles.microHeader, scale, ['fontSize', 'paddingVertical']),
      headerCell: scalePdfStyle(styles.headerCell, scale, [
        'fontSize',
        'paddingVertical',
        'paddingHorizontal',
      ]),
      cell: {
        ...scalePdfStyle(styles.cell, scale, ['fontSize', 'paddingVertical', 'paddingHorizontal']),
        minHeight: contentScale > 1.05 ? pdfScale(13, rowScale) : undefined,
      },
      totalCell: scalePdfStyle(styles.totalCell, scale, ['fontSize']),
      emptyCell: scalePdfStyle(styles.emptyCell, scale, ['minHeight', 'padding', 'fontSize']),
      microCell: {
        ...scalePdfStyle(styles.microCell, scale, ['fontSize', 'paddingVertical', 'paddingHorizontal']),
        minHeight: contentScale > 1.05 ? pdfScale(13, rowScale) : undefined,
      },
      gradeKey: scalePdfStyle(styles.gradeKey, coScale, ['marginTop', 'fontSize']),
      gradeRange: scalePdfStyle(styles.gradeRange, scale, [
        'marginTop',
        'paddingVertical',
        'paddingHorizontal',
        'fontSize',
      ]),
      coGrid: {
        ...styles.coGrid,
        flexWrap: coCount > 4 ? ('wrap' as const) : ('nowrap' as const),
      },
      coItem: {
        ...scalePdfStyle(styles.coItem, coScale, [
          'paddingHorizontal',
          'paddingVertical',
          'marginBottom',
          'borderRadius',
        ]),
        flex: undefined,
        width: coItemWidth,
        flexBasis: coItemWidth,
        flexGrow: 0,
        flexShrink: 0,
        marginRight: 0,
      },
      coName: scalePdfStyle(styles.coName, coScale, ['fontSize']),
      coGrade: scalePdfStyle(styles.coGrade, coScale, [
        'paddingHorizontal',
        'paddingVertical',
        'marginLeft',
      ]),
      coGradeText: scalePdfStyle(styles.coGradeText, coScale, ['fontSize']),
      computerGeneratedNotice: scalePdfStyle(styles.computerGeneratedNotice, scale, [
        'marginTop',
        'paddingVertical',
        'paddingHorizontal',
      ]),
      computerGeneratedTitle: scalePdfStyle(styles.computerGeneratedTitle, scale, ['fontSize']),
      computerGeneratedSub: scalePdfStyle(styles.computerGeneratedSub, scale, [
        'marginTop',
        'fontSize',
      ]),
    }),
    [contentScale, coCount, coItemWidth, coScale, rowScale, scale],
  );

  const contact = [data.school.phone, data.school.email, data.school.website ?? data.school.slug]
    .filter(Boolean)
    .join('   ·   ');
  const gradeRangeLine = [...(data.gradeBands ?? [])]
    .sort((a, b) => b.minPercentage - a.minPercentage)
    .map(
      (band) =>
        `${band.grade} ${compactNumber(band.minPercentage)}-${compactNumber(band.maxPercentage)}%`,
    )
    .join('   |   ');

  return (
    <Page
      size="A4"
      style={[
        docStyles.page,
        {
          fontSize: pdfScale(8, Math.min(scale, 1.15)),
          paddingBottom: 22,
        },
      ]}
    >
      <View style={[docStyles.topBar, { backgroundColor: ACCENT }]} />
      <View style={[docStyles.bottomBar, { backgroundColor: ACCENT }]} />

      <BrandHeader
        school={data.school}
        accent={ACCENT}
        soft={SOFT}
        logoDataUrl={assets.logoDataUrl}
        qrDataUrl={assets.qrDataUrl}
        scale={scale}
        badges={presentBadges([
          { label: 'Run by', value: dash(data.school.trustName, '—') },
          optionalBadge('Board', data.school.affiliatedBoard),
          { label: 'Reg. no.', value: dash(data.school.registrationNumber, '—') },
          optionalBadge('UDISE', data.school.udiseCode),
        ])}
      />

      <TitleBand
        title={data.scope === 'OVERALL' ? 'PROGRESS REPORT' : 'STATEMENT OF MARKS'}
        subtitle={`${data.sheetTitle} · Session ${dash(data.academicYear)}`}
        accent={ACCENT}
        soft={SOFT}
        subtitleAsPill
        scale={scale}
      />

      <SectionTitle title="STUDENT PARTICULARS" accent={ACCENT} scale={scale} />
      <View style={s.identityRow}>
        {assets.photoDataUrl ? (
          <View style={s.photoHolder}>
            <Image src={assets.photoDataUrl} style={s.photo} />
            <View style={[s.photoTag, { backgroundColor: ACCENT }]}>
              <Text style={s.photoTagText}>PHOTO</Text>
            </View>
          </View>
        ) : null}
        <View style={s.identityInfo}>
          <InfoGrid
            scale={scale}
            items={[
              { label: 'Student name', value: sheet.studentName, maxChars: 26 },
              { label: 'Class & section', value: sheet.className, maxChars: 20 },
              { label: 'Roll number', value: dash(sheet.rollNumber), maxChars: 12 },
              { label: 'Parent / guardian', value: dash(sheet.guardianName), maxChars: 24 },
              { label: 'Date of birth', value: formatDocumentDate(sheet.dateOfBirth), maxChars: 16 },
              {
                label: 'Address',
                value: dash(sheet.address ?? data.school.address),
                maxChars: 24,
              },
            ]}
          />
        </View>
      </View>

      <SectionTitle
        title="ACADEMIC PERFORMANCE"
        accent={ACCENT}
        scale={scale}
        right={`${subjectNames.length} subject${subjectNames.length === 1 ? '' : 's'}`}
      />
      <View style={s.table}>
        {subjectNames.length > 0 ? (
          <>
        {/* Level 1 — examination */}
        <View style={[s.tableRow, s.headerRow, singleWrittenOnly ? s.lastHeaderRow : undefined]}>
          <Text
            style={[s.groupHeader, s.headerDivider, { width: subjectWidth, textAlign: 'left' }]}
          >
            SUBJECT
          </Text>
          {examGroups.map((group) => (
            <View
              key={group.examId}
              style={[s.examHeaderGroup, s.headerDivider, { width: examGroupWidth }]}
            >
              {group.lead ? <Text style={s.examHeaderLead}>{group.lead}</Text> : null}
              {group.lead ? (
                <Text style={s.examHeaderRest}>{group.rest}</Text>
              ) : (
                <Text style={s.examHeader}>{group.name}</Text>
              )}
            </View>
          ))}
          <Text style={[s.groupHeader, s.headerDivider, { width: totalWidth }]}>TOTAL</Text>
          <Text style={[s.groupHeader, s.headerDivider, { width: percentageWidth }]}>%</Text>
          <Text style={[s.groupHeader, { width: gradeWidth }]}>GRADE</Text>
        </View>

        {!singleWrittenOnly ? (
          <>
            {/* Level 2 — evaluation type */}
            <View style={[s.tableRow, s.subHeaderRow]}>
              <View style={[s.subHeaderDivider, { width: subjectWidth }]} />
              {examGroups.map((group) => {
                const evalWidth = examGroupWidth / Math.max(1, group.evaluations.length);
                return (
                  <View
                    key={group.examId}
                    style={[s.subHeaderDivider, { width: examGroupWidth, flexDirection: 'row' }]}
                  >
                    {group.evaluations.map((type, evalIndex) => (
                      <Text
                        key={type}
                        style={[
                          s.subHeaderCell,
                          evalIndex < group.evaluations.length - 1 ? s.subHeaderDivider : undefined,
                          { width: evalWidth },
                        ]}
                      >
                        {EVALUATION_LABELS[type] ?? clip(String(type), 9)}
                      </Text>
                    ))}
                  </View>
                );
              })}
              <View style={[s.subHeaderDivider, { width: totalWidth }]} />
              <View style={[s.subHeaderDivider, { width: percentageWidth }]} />
              <View style={{ width: gradeWidth }} />
            </View>

            {/* Level 3 — full marks and obtained marks */}
            <View style={[s.tableRow, s.subHeaderRow, s.lastHeaderRow]}>
              <View style={[s.subHeaderDivider, { width: subjectWidth }]} />
              {examGroups.map((group) => {
                const evalWidth = examGroupWidth / Math.max(1, group.evaluations.length);
                return (
                  <View
                    key={group.examId}
                    style={[s.subHeaderDivider, { width: examGroupWidth, flexDirection: 'row' }]}
                  >
                    {group.evaluations.map((type, evalIndex) => (
                      <View
                        key={type}
                        style={[
                          evalIndex < group.evaluations.length - 1 ? s.subHeaderDivider : undefined,
                          { width: evalWidth, flexDirection: 'row' },
                        ]}
                      >
                        <Text style={[s.microHeader, s.subHeaderDivider, { width: '50%' }]}>
                          F.M.
                        </Text>
                        <Text style={[s.microHeader, { width: '50%' }]}>O.M.</Text>
                      </View>
                    ))}
                  </View>
                );
              })}
              <View style={[s.subHeaderDivider, { width: totalWidth }]} />
              <View style={[s.subHeaderDivider, { width: percentageWidth }]} />
              <View style={{ width: gradeWidth }} />
            </View>
          </>
        ) : null}
          </>
        ) : null}

        {subjectNames.length === 0 ? (
          <Text style={s.emptyCell}>
            No published subject marks are available for this record yet. Publish the exam results
            to populate the academic table.
          </Text>
        ) : (
          subjectNames.map((name, rowIndex) => {
            const subjectMeta = subjectMetaByName.get(name);
            const isOptional = Boolean(subjectMeta?.isOptional);
            const countedInAggregate =
              isOptional &&
              allSubjects.some(
                (subject) => subject.name === name && subject.includedInAggregate,
              );
            const rowTone = isOptional
              ? countedInAggregate
                ? rowIndex % 2 === 1 ? s.optionalCountedAltRow : s.optionalCountedRow
                : rowIndex % 2 === 1 ? s.optionalExcludedAltRow : s.optionalExcludedRow
              : rowIndex % 2 === 1 ? s.altRow : undefined;
            const subjectTone = isOptional
              ? countedInAggregate ? s.optionalCountedSubject : s.optionalExcludedSubject
              : undefined;

            let aggregateObtained = 0;
            let aggregateFull = 0;
            let aggregateGrade: string | null = null;
            for (const exam of exams) {
              const subject = findSubject(exam.examId, name);
              if (subject && subject.outcome !== 'ABSENT' && subject.obtained !== null) {
                aggregateObtained += Number(subject.obtained);
                aggregateFull += Number(subject.fullMarks);
                aggregateGrade = subject.grade ?? aggregateGrade;
              }
            }
            const aggregatePercentage =
              aggregateFull > 0 ? (aggregateObtained / aggregateFull) * 100 : null;

            return (
              <View
                key={name}
                wrap={false}
                style={[s.tableRow, rowTone]}
              >
                <Text
                  style={[
                    s.cell,
                    s.subjectCell,
                    s.bodyDivider,
                    subjectTone,
                    { width: subjectWidth },
                  ]}
                >
                  {clip(name, subjectWidth >= 150 ? 26 : 18)}
                </Text>
                {examGroups.map((group, groupIndex) => {
                  const subject = findSubject(exams[groupIndex]!.examId, name);
                  const evaluations = evaluationsOf(subject);
                  const evalWidth = examGroupWidth / Math.max(1, group.evaluations.length);
                  return (
                    <View
                      key={group.examId}
                      style={[s.bodyDivider, { width: examGroupWidth, flexDirection: 'row' }]}
                    >
                      {group.evaluations.map((type, evalIndex) => {
                        const value = evaluations.find((item) => item.type === type);
                        const markText = value
                          ? value.obtained === null
                            ? subject?.outcome === 'ABSENT'
                              ? 'AB'
                              : subject?.outcome === 'EXEMPT'
                                ? 'EX'
                                : '—'
                            : value.obtained
                          : '—';
                        if (singleWrittenOnly) {
                          return (
                            <Text
                              key={type}
                              style={[s.cell, s.strongCell, { width: evalWidth }]}
                            >
                              {markText}
                            </Text>
                          );
                        }
                        return (
                          <View
                            key={type}
                            style={[
                              evalIndex < group.evaluations.length - 1 ? s.bodyDivider : undefined,
                              { width: evalWidth, flexDirection: 'row' },
                            ]}
                          >
                            <Text
                              style={[s.cell, s.microCell, s.bodyDivider, { width: '50%' }]}
                            >
                              {value ? value.fullMarks : '—'}
                            </Text>
                            <Text
                              style={[
                                s.cell,
                                s.microCell,
                                s.strongCell,
                                { width: '50%' },
                              ]}
                            >
                              {markText}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  );
                })}
                <Text
                  style={[s.cell, s.strongCell, s.bodyDivider, { width: totalWidth }]}
                >
                  {aggregateFull > 0 ? `${aggregateObtained}/${aggregateFull}` : '—'}
                </Text>
                <Text
                  style={[s.cell, s.strongCell, s.bodyDivider, { width: percentageWidth }]}
                >
                  {percentageText(aggregatePercentage)}
                </Text>
                <Text style={[s.cell, s.strongCell, { width: gradeWidth }]}>
                  {aggregateGrade ?? '—'}
                </Text>
              </View>
            );
          })
        )}

        {subjectNames.length > 0 ? (
          <View style={[s.tableRow, s.totalRow]} wrap={false}>
            <Text
              style={[s.cell, s.totalCell, s.totalDivider, { width: subjectWidth }]}
            >
              EXAM TOTAL
            </Text>
            {exams.map((exam) => (
              <Text
                key={exam.examId}
                style={[s.cell, s.totalCell, s.totalDivider, { width: examGroupWidth }]}
              >
                {exam.row?.result
                  ? `${exam.row.result.totalObtained}/${exam.row.result.totalFull}`
                  : '—'}
              </Text>
            ))}
            <Text
              style={[s.cell, s.totalCell, s.totalDivider, { width: totalWidth }]}
            >
              {sheet.totalObtained}/{sheet.totalFull}
            </Text>
            <Text
              style={[s.cell, s.totalCell, s.totalDivider, { width: percentageWidth }]}
            >
              {percentageText(sheet.percentage)}
            </Text>
            <Text style={[s.cell, s.totalCell, { width: gradeWidth }]}>
              {dash(sheet.grade)}
            </Text>
          </View>
        ) : null}
      </View>

      {gradeRangeLine ? (
        <Text style={s.gradeRange}>
          {clip(`GRADE RANGE   ${gradeRangeLine}`, 150)}
        </Text>
      ) : null}

      <ColorLegendNote scale={scale} />

      {data.coScholastic.length > 0 ? (
        <>
          <SectionTitle
            title="CO-SCHOLASTIC ASSESSMENT"
            accent={ACCENT}
            scale={scale}
            right={`${data.coScholastic.length} activities`}
          />
          <View style={s.coGrid}>
            {data.coScholastic.map((record, index) => (
              <View
                key={record.name}
                style={[
                  s.coItem,
                  index < data.coScholastic.length - 1 && (index + 1) % coColumns !== 0
                    ? { marginRight: coGap }
                    : undefined,
                ]}
                wrap={false}
              >
                <Text style={s.coName}>{clip(record.name, Math.round(24 / coScale))}</Text>
                <View
                  style={[
                    s.coGrade,
                    { backgroundColor: record.grade === 'D' ? '#FEF3C7' : SOFT },
                  ]}
                >
                  <Text
                    style={[
                      s.coGradeText,
                      { color: record.grade === 'D' ? '#92400E' : ACCENT },
                    ]}
                  >
                    {clip(record.grade, 5)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={s.gradeKey}>
            GRADE KEY   A — Excellent   ·   B — Good   ·   C — Satisfactory   ·   D — Needs improvement
          </Text>
        </>
      ) : null}

      <MetricStrip
        scale={scale}
        items={[
          {
            label: 'Marks secured',
            value: `${sheet.totalObtained}/${sheet.totalFull}`,
            color: ACCENT,
            soft: SOFT,
          },
          {
            label: 'Percentage',
            value: `${sheet.percentage.toFixed(2)}%`,
            color: THEME.qrCorner,
            soft: THEME.soft,
          },
          { label: 'Final grade', value: dash(sheet.grade), color: THEME.deep, soft: THEME.softest },
          {
            label: 'Class rank',
            value: sheet.rank ? `#${sheet.rank}` : '—',
            color: THEME.qrCorner,
            soft: THEME.softest,
          },
          { label: 'Result', value: outcome.label, color: outcome.color, soft: outcome.soft },
        ]}
      />

      <View style={s.bottomSpacer} />
      <View wrap={false}>
        {data.showSignatures !== false ? (
          <SignatureRow
            scale={scale}
            items={[
              { label: 'Class teacher' },
              { label: 'Principal' },
              { label: 'Parent / guardian' },
            ]}
          />
        ) : (
          <View style={s.computerGeneratedNotice}>
            <Text style={s.computerGeneratedTitle}>
              This is a computer-generated document. No signature is required.
            </Text>
            <Text style={s.computerGeneratedSub}>
              Digitally generated from the published academic record.
            </Text>
          </View>
        )}

        <FooterBand
          accent={ACCENT}
          soft={SOFT}
          scale={scale}
          logoDataUrl={assets.fullBrandLogoDataUrl}
          lines={[
            [
              sheet.status === 'COMPLETE'
                ? 'VERIFIED ACADEMIC RECORD'
                : 'PROVISIONAL RECORD — NOT FINALIZED',
              `ISSUED ${formatDocumentDate(data.publishedDate)}`,
            ]
              .filter(Boolean)
              .join('   ·   '),
            contact,
          ]}
        />
      </View>
    </Page>
  );
}

export function MarksheetDocument({
  data,
  assets = {},
}: {
  data: MarksheetPdfData;
  assets?: DocumentAssets;
}) {
  return (
    <Document
      title={`Marksheet - ${data.sheet.studentName}`}
      author={data.school.name}
      subject={`${data.sheetTitle} - ${data.sheet.className}`}
      creator="MarksMint"
    >
      <MarksheetPage data={data} assets={assets} />
    </Document>
  );
}

export function MarksheetPdfPreview({
  data,
  onReady,
}: {
  data: MarksheetPdfData;
  onReady?: (blob: Blob) => void;
}) {
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const key = useMemo(
    () =>
      JSON.stringify([
        data.sheet.studentId,
        data.scope,
        data.sheetTitle,
        data.academicYear,
        data.school.logoUrl ?? '',
        data.sheet.photoUrl ?? '',
        data.school.name,
        data.school.branchName ?? '',
        data.publishedDate ?? '',
        data.showSignatures !== false,
        data.coScholastic.length,
        data.sheet.totalObtained,
        data.sheet.totalFull,
        data.sheet.percentage,
        data.sheet.grade ?? '',
        data.sheet.rank ?? '',
        data.sheet.status,
        data.sheet.outcome,
      ]),
    [data],
  );
  const dataRef = useRef(data);
  dataRef.current = data;

  const [pages, setPages] = useState<string[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let active = true;
    setPages([]);
    setError(null);
    setProgress(0);

    void (async () => {
      const blob = await generateMarksheetPdfBlob(dataRef.current, (percent) => {
        if (active) setProgress(Math.round(percent * 0.7));
      });
      if (!active) return;
      onReadyRef.current?.(blob);
      const images = await pdfBlobToPageDataUrls(blob, 1.6, (percent) => {
        if (active) setProgress(70 + Math.round(percent * 0.3));
      });
      if (active) {
        setPages(images);
        setProgress(100);
      }
    })().catch((cause) => {
      if (active) setError(cause);
    });

    return () => {
      active = false;
    };
  }, [key]);

  if (error) {
    return (
      <div className="pdf-canvas">
        <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
          <p className="text-sm font-semibold text-[#B91C1C]">Could not prepare the preview</p>
          <p className="max-w-sm text-xs leading-relaxed text-[#64748B]">
            {error instanceof Error ? error.message : 'Close the dialog and try again.'}
          </p>
        </div>
      </div>
    );
  }

  if (pages.length === 0) {
    return (
      <div className="pdf-canvas">
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-[#CBD5E1] border-t-[#0F766E]" />
          <p className="text-sm font-semibold text-[#0F766E]">Preparing A4 preview.</p>
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[#E2E8F0]">
            <div className="h-full rounded-full bg-[#0F766E] transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="max-w-xs text-xs leading-relaxed text-[#64748B]">
            Generating the marksheet PDF preview. Print and download will reuse this same document.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pdf-canvas bg-[#EEF2F7] p-3 sm:p-5" style={{ overflowY: 'auto', overflowX: 'hidden' }}>
      <div className="mx-auto flex w-full max-w-[794px] flex-col gap-4">
        {pages.map((src, index) => (
          <img
            key={index}
            src={src}
            alt={`Marksheet page ${index + 1}`}
            className="w-full rounded-sm bg-white shadow-[0_2px_12px_rgba(15,23,42,0.12)]"
            style={{ display: 'block' }}
          />
        ))}
      </div>
    </div>
  );
}
export async function generateMarksheetPdfBlob(
  data: MarksheetPdfData,
  onProgress?: PdfProgressCallback,
): Promise<Blob> {
  onProgress?.(0);
  const assets = await assetsFor(data, (percent) =>
    onProgress?.(scalePercent(percent, SINGLE_DOC_ASSET_PERCENT)),
  );
  onProgress?.(SINGLE_DOC_ASSET_PERCENT);
  await yieldToUi();
  const blob = await pdf(<MarksheetDocument data={data} assets={assets} />).toBlob();
  onProgress?.(100);
  await yieldToUi();
  return blob;
}

export function marksheetFilename(data: MarksheetPdfData): string {
  return `marksheet-${pdfSafeName(`${data.sheet.rollNumber}-${data.sheet.studentName}`)}.pdf`;
}

export async function downloadMarksheetPdf(
  data: MarksheetPdfData,
  onProgress?: PdfProgressCallback,
): Promise<void> {
  downloadPdfBlob(await generateMarksheetPdfBlob(data, onProgress), marksheetFilename(data));
}

export async function printMarksheetPdf(
  data: MarksheetPdfData,
  onProgress?: PdfProgressCallback,
): Promise<void> {
  printPdfBlob(await generateMarksheetPdfBlob(data, onProgress), marksheetFilename(data));
}

/* ------------------------------------------------------------------ */

/** Reuse an already-generated marksheet PDF blob (e.g. the preview blob). */
export function downloadMarksheetBlob(blob: Blob, data: MarksheetPdfData): void {
  downloadPdfBlob(blob, marksheetFilename(data));
}

/** Reuse an already-generated marksheet PDF blob (e.g. the preview blob). */
export function printMarksheetBlob(blob: Blob, data: MarksheetPdfData): void {
  printPdfBlob(blob, marksheetFilename(data));
}
/* Bulk document (one A4 page per student)                            */
/* ------------------------------------------------------------------ */

export function AllMarksheetsDocument({
  items,
  assets,
}: {
  items: MarksheetPdfData[];
  assets: DocumentAssets[];
}) {
  return (
    <Document title="Marksheets" author={items[0]?.school.name} creator="MarksMint">
      {items.map((item, index) => (
        <MarksheetPage key={`${item.sheet.studentId}-${index}`} data={item} assets={assets[index] ?? {}} />
      ))}
    </Document>
  );
}

/**
 * In-modal preview of the combined document. The combined PDF is generated
 * once for the current student set and rendered as page images (no browser
 * PDF plugin/iframe). The generated blob is handed back to the page so print
 * / download reuse the exact document the user is looking at.
 */
export function AllMarksheetsPdfPreview({
  items,
  onReady,
}: {
  items: MarksheetPdfData[];
  onReady?: (blob: Blob) => void;
}) {
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const assetKey = useMemo(
    () =>
      JSON.stringify(
        items.map((item) => [
          item.sheet.studentId,
          item.school.logoUrl ?? '',
          item.sheet.photoUrl ?? '',
          qrPayload(item),
          item.scope,
        ]),
      ),
    [items],
  );
  const previewItems = useMemo(() => itemsRef.current, [assetKey]);
  const [pages, setPages] = useState<string[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let active = true;
    setPages([]);
    setError(null);
    setProgress(0);

    void (async () => {
      const blob = await generateAllMarksheetsPdfBlob(previewItems, (percent) => {
        if (active) setProgress(Math.round(percent * 0.7));
      });
      if (!active) return;
      onReadyRef.current?.(blob);
      const images = await pdfBlobToPageDataUrls(blob, 1.4, (percent) => {
        if (active) setProgress(70 + Math.round(percent * 0.3));
      });
      if (active) {
        setPages(images);
        setProgress(100);
      }
    })().catch((cause) => {
      if (active) setError(cause);
    });

    return () => {
      active = false;
    };
  }, [previewItems]);

  if (error) {
    return (
      <div className="pdf-canvas">
        <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
          <p className="text-sm font-semibold text-[#B91C1C]">Could not prepare the preview</p>
          <p className="max-w-sm text-xs leading-relaxed text-[#64748B]">
            {error instanceof Error ? error.message : 'Close the dialog and try again.'}
          </p>
        </div>
      </div>
    );
  }

  if (pages.length === 0) {
    return (
      <div className="pdf-canvas">
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-[#CBD5E1] border-t-[#0F766E]" />
          <p className="text-sm font-semibold text-[#0F766E]">
            Preparing {previewItems.length} marksheets.
          </p>
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[#E2E8F0]">
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[11px] text-[#64748B]">{progress}% complete</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pdf-canvas bg-[#EEF2F7] p-3 sm:p-5" style={{ overflowY: 'auto', overflowX: 'hidden' }}>
      <div className="mx-auto flex w-full max-w-[794px] flex-col gap-4">
        {pages.map((src, index) => (
          <img
            key={index}
            src={src}
            alt={`Marksheet page ${index + 1}`}
            loading="lazy"
            className="w-full rounded-sm bg-white shadow-[0_2px_12px_rgba(15,23,42,0.12)]"
            style={{ display: 'block' }}
          />
        ))}
      </div>
    </div>
  );
}

export async function generateAllMarksheetsPdfBlob(
  items: MarksheetPdfData[],
  onProgress?: PdfProgressCallback,
): Promise<Blob> {
  onProgress?.(0);
  const assets = await mapWithConcurrency(
    items,
    4,
    (item) => assetsFor(item),
    (completed) =>
      onProgress?.(scalePercent((completed / Math.max(1, items.length)) * 100, BULK_ASSET_PERCENT)),
  );
  onProgress?.(BULK_ASSET_PERCENT);
  await yieldToUi();
  const blob = await pdf(<AllMarksheetsDocument items={items} assets={assets} />).toBlob();
  onProgress?.(100);
  await yieldToUi();
  return blob;
}

export async function downloadAllMarksheetsPdf(
  items: MarksheetPdfData[],
  onProgress?: PdfProgressCallback,
): Promise<void> {
  downloadPdfBlob(
    await generateAllMarksheetsPdfBlob(items, onProgress),
    'marksmint-marksheets.pdf',
  );
}

export async function printAllMarksheetsPdf(
  items: MarksheetPdfData[],
  onProgress?: PdfProgressCallback,
): Promise<void> {
  printPdfBlob(
    await generateAllMarksheetsPdfBlob(items, onProgress),
    'marksmint-marksheets.pdf',
  );
}

/** Reuse the blob already shown in the bulk preview. */
export function downloadAllMarksheetsBlob(blob: Blob): void {
  downloadPdfBlob(blob, 'marksmint-marksheets.pdf');
}

/** Reuse the blob already shown in the bulk preview. */
export function printAllMarksheetsBlob(blob: Blob): void {
  printPdfBlob(blob, 'marksmint-marksheets.pdf');
}

const styles = StyleSheet.create({
  bottomSpacer: {
    flexGrow: 1,
    minHeight: 0,
  },
  identityRow: {
    flexDirection: 'row',
  },
  photoHolder: {
    width: 68,
    height: 82,
    marginRight: 8,
    borderWidth: 0.8,
    borderColor: THEME.border,
    borderRadius: 6,
    backgroundColor: THEME.softest,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photo: {
    width: 66,
    height: 80,
    objectFit: 'cover',
  },
  photoInitial: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 22,
  },
  photoTag: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    paddingHorizontal: 4,
    paddingVertical: 1.5,
  },
  photoTagText: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 4.5,
    letterSpacing: 0.5,
  },
  identityInfo: {
    flex: 1,
  },
  table: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#0F172A',
    borderRadius: 6,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  altRow: {
    backgroundColor: SUBJECT_TONES.compulsory.softOdd,
  },
  optionalCountedRow: {
    backgroundColor: SUBJECT_TONES.counted.softEven,
  },
  optionalCountedAltRow: {
    backgroundColor: SUBJECT_TONES.counted.softOdd,
  },
  optionalExcludedRow: {
    backgroundColor: SUBJECT_TONES.excluded.softEven,
  },
  optionalExcludedAltRow: {
    backgroundColor: SUBJECT_TONES.excluded.softOdd,
  },
  optionalCountedSubject: {
    color: SUBJECT_TONES.counted.color,
  },
  optionalExcludedSubject: {
    color: SUBJECT_TONES.excluded.color,
  },
  totalRow: {
    backgroundColor: '#FFFBEB',
    borderBottomWidth: 0,
    borderTopWidth: 1,
    borderTopColor: '#B45309',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  headerDivider: {
    borderRightWidth: 0.8,
    borderRightColor: THEME.border,
  },
  subHeaderDivider: {
    borderRightWidth: 0.6,
    borderRightColor: THEME.border,
  },
  bodyDivider: {
    borderRightWidth: 0.6,
    borderRightColor: '#CBD5E1',
  },
  totalDivider: {
    borderRightWidth: 0.8,
    borderRightColor: '#FCD34D',
  },
  groupHeader: {
    flexShrink: 0,
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7.6,
    letterSpacing: 0.4,
    paddingVertical: 6,
    paddingHorizontal: 4,
    textAlign: 'center',
  },
  examHeaderGroup: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  examHeader: {
    flexShrink: 0,
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 5.8,
    letterSpacing: 0.2,
    lineHeight: 1.15,
    textAlign: 'center',
  },
  examHeaderLead: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7.4,
    letterSpacing: 0.2,
    lineHeight: 1.05,
    textAlign: 'center',
  },
  examHeaderRest: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 5.2,
    letterSpacing: 0.1,
    lineHeight: 1.15,
    marginTop: 1,
    textAlign: 'center',
  },
  headerRow: {
    backgroundColor: ACCENT,
    borderBottomWidth: 0.8,
    borderBottomColor: ACCENT,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  subHeaderRow: {
    backgroundColor: THEME.softest,
    borderBottomWidth: 0.5,
    borderBottomColor: THEME.border,
  },
  lastHeaderRow: {
    borderBottomWidth: 1,
    borderBottomColor: ACCENT,
  },
  subHeaderCell: {
    flexShrink: 0,
    color: THEME.primary,
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.2,
    paddingVertical: 4,
    textAlign: 'center',
  },
  microHeader: {
    flexShrink: 0,
    color: '#475569',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 5.8,
    paddingVertical: 2,
    textAlign: 'center',
  },
  headerCell: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7,
    letterSpacing: 0.4,
    paddingVertical: 6,
    paddingHorizontal: 4,
    textAlign: 'center',
  },
  cell: {
    flexShrink: 0,
    paddingVertical: 5,
    paddingHorizontal: 4,
    fontSize: 8.5,
    color: '#334155',
    textAlign: 'center',
  },
  subjectCell: {
    color: SUBJECT_TONES.compulsory.color,
    fontFamily: PDF_FONT_BOLD,
    textAlign: 'left',
  },
  strongCell: {
    fontFamily: PDF_FONT_BOLD,
    color: '#0F172A',
  },
  totalCell: {
    fontFamily: PDF_FONT_BOLD,
    color: '#92400E',
    fontSize: 7.4,
  },
  emptyCell: {
    minHeight: 170,
    padding: 24,
    textAlign: 'center',
    color: '#64748B',
    fontSize: 9,
  },
  microCell: {
    flexShrink: 0,
    paddingVertical: 5,
    paddingHorizontal: 1,
    fontSize: 8,
  },
  gradeKey: {
    marginTop: 4,
    color: '#64748B',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.6,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  gradeRange: {
    marginTop: 6,
    borderWidth: 0.6,
    borderColor: THEME.border,
    borderRadius: 5,
    backgroundColor: SOFT,
    paddingVertical: 5,
    paddingHorizontal: 8,
    color: ACCENT,
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7.2,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  coGrid: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
  },
  coItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 0.6,
    borderColor: '#E2E8F0',
    borderRadius: 5,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginBottom: 4,
    marginRight: 4,
  },
  coName: {
    flex: 1,
    color: '#334155',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7.4,
  },
  coGrade: {
    borderRadius: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 5,
  },
  coGradeText: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 8.5,
  },
  computerGeneratedNotice: {
    marginTop: 4,
    borderWidth: 0.8,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  computerGeneratedTitle: {
    color: '#334155',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 8.2,
    textAlign: 'center',
  },
  computerGeneratedSub: {
    marginTop: 2,
    color: '#64748B',
    fontSize: 7,
    textAlign: 'center',
  },
});