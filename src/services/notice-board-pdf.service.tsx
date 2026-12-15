/**
 * Frontend PDF generation for the exam-wise, class-wise notice board result
 * sheet. Only published snapshot rows are passed in; this service never
 * recalculates marks, percentages or ranks.
 *
 * Rendered with @react-pdf/renderer as A4 landscape pages, with the school
 * header and table heading repeated on every page.
 */

import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SchoolProfile } from '../types/profile.js';
import type { TabulationRow, TabulationSheet } from '../types/results.js';
import { PRINT_THEMES } from '../constants/print-themes.js';
import { PDF_FONT, PDF_FONT_BOLD } from './pdf/print-fonts.js';
import { layoutScale, printDensity } from './pdf/print-density.js';
import {
  SINGLE_DOC_ASSET_PERCENT,
  scalePercent,
  yieldToUi,
  type PdfProgressCallback,
} from './pdf/pdf-progress.js';
import { pdfBlobToPageDataUrls } from './pdf/pdf-page-images.js';
import {
  BrandHeader,
  FooterBrandMark,
  FooterTopBorder,
  TitleBand,
  buildDocumentAssets,
  clip,
  dash,
  optionalBadge,
  presentBadges,
  scalePdfStyle,
} from './pdf/pdf-shared.js';
import type { DocumentSchool } from './pdf/pdf-shared.js';

export interface NoticeBoardPdfData {
  school: SchoolProfile;
  examinationName: string;
  academicYearName: string;
  className: string;
  publishedDate: string | null;
  publicationVersion: number;
  tabulation: TabulationSheet;
}

/** Printable notice boards keep the teal palette (never red or pink). */
const THEME = PRINT_THEMES.noticeBoard;
const ACCENT = THEME.primary;
const SOFT = THEME.soft;
const CONTENT_WIDTH = 841.89 - 56; // A4 landscape minus 28pt margins
const PAGE_PADDING_BOTTOM = 80;
const FOOTER_BOTTOM = 32;
// A4 landscape height minus the page padding. The footer card sits inside the
// reserved bottom band and spans the same content width as the table.
const CONTENT_HEIGHT = 595.28 - 24 - PAGE_PADDING_BOTTOM;
// Brand header + title band + table heading. The brand band grows when the
// school has a motto, address and badges, so budget for the taller variant.
// A too-small allowance lets @react-pdf push the final row onto an overflow
// page that does not repeat the table heading - the "last student spilled off
// the list" bug. Grouped subject/evaluation and FM/OM headers add extra rows.
const HEADER_ALLOWANCE = 210;
const BASE_ROW_HEIGHT = 27;

/** Taller main-table rows mean fewer students fit on one sheet. */
function rowsPerPageFor(rowScale: number): number {
  const rowHeight = BASE_ROW_HEIGHT * rowScale;
  const available = CONTENT_HEIGHT - HEADER_ALLOWANCE;
  return Math.max(6, Math.min(10, Math.floor(available / rowHeight)));
}

type NoticeStyles = typeof styles;

/**
 * Sparse notice boards change the table's vertical rhythm, not its type size.
 * The school header and signature footer stay exactly at their base size.
 */
function sheetStyles(rowScale: number): NoticeStyles {
  return {
    ...styles,
    tableHeader: scalePdfStyle(styles.tableHeader, rowScale, ['minHeight']),
    row: scalePdfStyle(styles.row, rowScale, ['minHeight']),
    cell: scalePdfStyle(styles.cell, rowScale, ['paddingVertical']),
  };
}

type TextAlign = 'left' | 'center' | 'right';

interface Column {
  key: string;
  label: string;
  subLabel?: string;
  width: number;
  align: TextAlign;
  subjectId?: string;
  evaluationType?: string;
  compact?: boolean;
  kind?: 'group-fm' | 'group-om' | 'plain';
  groupKey?: string;
  subjectKey?: string;
  subjectLabel?: string;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 24,
    paddingBottom: PAGE_PADDING_BOTTOM,
    paddingHorizontal: 28,
    backgroundColor: '#FFFFFF',
    fontFamily: PDF_FONT,
    fontSize: 9,
    color: '#0F172A',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: ACCENT,
    borderRadius: 3,
    minHeight: 28,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 0.6,
    borderColor: '#0B5F56',
  },
  row: {
    flexDirection: 'row',
    minHeight: 26,
    alignItems: 'center',
    borderBottomColor: '#CBD5E1',
    borderBottomWidth: 0.6,
    borderLeftColor: '#CBD5E1',
    borderLeftWidth: 0.6,
    borderRightColor: '#CBD5E1',
    borderRightWidth: 0.6,
  },
  rowAlt: {
    backgroundColor: '#F8FAFC',
  },
  cell: {
    paddingHorizontal: 5,
    paddingVertical: 4,
    justifyContent: 'center',
    borderRightColor: '#CBD5E1',
    borderRightWidth: 0.5,
  },
  headerCell: {
    borderRightColor: ACCENT,
    borderRightWidth: 0.5,
  },
  cellText: {
    fontSize: 9,
    color: '#0F172A',
  },
  headerText: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 8.5,
    color: '#FFFFFF',
  },
  headerTextCompact: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7.5,
    color: '#FFFFFF',
  },
  nameText: {
    fontFamily: PDF_FONT_BOLD,
  },
  rankText: {
    fontFamily: PDF_FONT_BOLD,
    color: ACCENT,
  },
  obtainedText: {
    fontFamily: PDF_FONT_BOLD,
    color: '#0F172A',
  },
  fullMarksText: {
    color: '#94A3B8',
    fontFamily: PDF_FONT,
  },
  absentText: {
    color: '#B45309',
    fontFamily: PDF_FONT_BOLD,
  },
  emptyText: {
    fontSize: 10,
    color: '#64748B',
    paddingVertical: 16,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    left: 28,
    right: 28,
    bottom: FOOTER_BOTTOM,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 9,
  },
  footerLeftCol: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    paddingRight: 16,
  },
  footerLeft: {
    fontSize: 7.5,
    color: '#64748B',
    lineHeight: 1.5,
  },
  footerRight: {
    alignItems: 'flex-end',
    width: 180,
    marginRight: 16,
  },
  footerBrand: {
    alignItems: 'flex-end',
  },
  signatureLabel: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 8.5,
    color: '#334155',
    marginBottom: 4,
  },
  signatureLine: {
    borderBottomColor: '#64748B',
    borderBottomWidth: 0.8,
    width: 150,
    marginBottom: 4,
  },
  footerNote: {
    fontSize: 7,
    color: '#64748B',
    textAlign: 'right',
  },
});

function toNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function schoolAddress(school: SchoolProfile): string | undefined {
  const address = [
    school.addressLine1,
    school.addressLine2,
    school.block,
    school.city,
    school.district,
    school.state,
    school.postalCode,
    school.country,
  ]
    .filter(Boolean)
    .join(', ');
  return address || undefined;
}

function toDocumentSchool(school: SchoolProfile): DocumentSchool {
  return {
    name: school.name,
    branchName: school.branchName,
    motto: school.motto,
    logoUrl: school.logoUrl,
    address: schoolAddress(school),
    trustName: school.trustName,
    affiliatedBoard: school.affiliatedBoard,
    registrationNumber: school.registrationNumber,
    udiseCode: school.udiseCode,
    phone: school.phone,
    email: school.email,
    website: school.website,
    slug: school.slug,
  };
}

function qrPayload(data: NoticeBoardPdfData): string {
  const examYear = [data.examinationName, data.academicYearName].filter(Boolean).join('-');
  return `${['MarksMint', data.school.name, examYear, data.className].filter(Boolean).join(' > ')}.`;
}

function subjectHeader(subject: TabulationSheet['subjects'][number], compact: boolean): string {
  const code = typeof subject.code === 'string' ? subject.code.trim() : '';
  if (compact && code) return code.toUpperCase();
  if (!compact) return subject.name.toUpperCase();
  if (code) return code.toUpperCase();
  const words = subject.name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    const initials = words.map((w) => w[0]).join('').toUpperCase();
    if (initials.length >= 2 && initials.length <= 5) return initials;
  }
  return subject.name.toUpperCase().slice(0, 4);
}

const EVALUATION_LABELS: Record<string, string> = {
  WRITTEN: 'Written',
  ORAL: 'Oral',
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  INTERNAL: 'Internal',
  TOTAL: 'Total',
  OTHER: 'Other',
};

function buildColumns(
  subjects: TabulationSheet['subjects'],
  rows: TabulationRow[],
): Column[] {
  const expanded: Array<{
    groupKey: string;
    groupLabel: string;
    subjectId: string;
    subjectKey: string;
    subjectLabel: string;
    evaluationType?: string;
  }> = [];

  for (const subject of subjects) {
    const subjectKey = `subject:${subject.id}`;
    const subjectLabel = subjectHeader(subject, subjects.length > 7);
    let evalTypes = Array.isArray(subject.evaluationTypes) ? subject.evaluationTypes : [];

    // Older snapshots can have evaluation marks on the rows but no metadata on
    // the subject. Recover the types from the rows so the sheet still shows the
    // evaluation sub-columns.
    if (evalTypes.length === 0) {
      const seen = new Set<string>();
      for (const row of rows) {
        for (const evaluation of row.subjects[subject.id]?.evaluations ?? []) {
          const type = String(evaluation.type ?? '').toUpperCase();
          if (!type || seen.has(type)) continue;
          seen.add(type);
          evalTypes.push({
            type,
            label: EVALUATION_LABELS[type] ?? type,
            fullMarks: evaluation.fullMarks,
          });
        }
      }
    }

    if (evalTypes.length > 0) {
      for (const evaluation of evalTypes) {
        const type = String(evaluation.type ?? '').toUpperCase() || 'OTHER';
        const evalLabel = evaluation.label || EVALUATION_LABELS[type] || type;
        expanded.push({
          groupKey: `${subjectKey}:${type}`,
          groupLabel: evalLabel,
          subjectId: subject.id,
          subjectKey,
          subjectLabel,
          evaluationType: type,
        });
      }
    } else {
      expanded.push({
        groupKey: `${subjectKey}:TOTAL`,
        groupLabel: 'TOTAL',
        subjectId: subject.id,
        subjectKey,
        subjectLabel,
      });
    }
  }

  // Each evaluation renders as two sub-columns: F.M. and O.M.
  const groupCount = expanded.length;
  const compact = groupCount > 6;
  const roomy = groupCount <= 3;
  const rollWidth = compact ? 44 : roomy ? 60 : 52;
  const nameWidth = compact ? 120 : roomy ? 170 : 140;
  const totalWidth = compact ? 62 : 72;
  const percentWidth = compact ? 52 : 60;
  const rankWidth = compact ? 42 : 48;
  const fixedWidth = rollWidth + nameWidth + totalWidth + percentWidth + rankWidth;
  const groupWidth = groupCount > 0 ? (CONTENT_WIDTH - fixedWidth) / groupCount : 0;
  const subWidth = groupWidth / 2;

  const subjectColumns: Column[] = expanded.flatMap((group) => [
    {
      key: `${group.groupKey}:fm`,
      label: 'F.M.',
      width: subWidth,
      align: 'center' as const,
      subjectId: group.subjectId,
      evaluationType: group.evaluationType,
      compact,
      kind: 'group-fm' as const,
      groupKey: group.groupKey,
      subjectKey: group.subjectKey,
      subjectLabel: group.subjectLabel,
    },
    {
      key: `${group.groupKey}:om`,
      label: 'O.M.',
      width: subWidth,
      align: 'center' as const,
      subjectId: group.subjectId,
      evaluationType: group.evaluationType,
      compact,
      kind: 'group-om' as const,
      groupKey: group.groupKey,
      subjectKey: group.subjectKey,
      subjectLabel: group.subjectLabel,
    },
  ]);

  return [
    { key: 'roll', label: 'ROLL', width: rollWidth, align: 'center', compact, kind: 'plain' },
    { key: 'name', label: 'STUDENT NAME', width: nameWidth, align: 'left', compact, kind: 'plain' },
    ...subjectColumns,
    { key: 'total', label: 'TOTAL', width: totalWidth, align: 'center', compact, kind: 'plain' },
    { key: 'percent', label: '%', width: percentWidth, align: 'center', compact, kind: 'plain' },
    { key: 'rank', label: 'RANK', width: rankWidth, align: 'center', compact, kind: 'plain' },
  ];
}

function formatMark(row: TabulationRow, subjectId: string): { text: string; muted?: boolean; absent?: boolean } {
  const mark = row.subjects[subjectId];
  if (!mark) return { text: '-', muted: true };
  if (mark.outcome === 'ABSENT') return { text: 'AB', absent: true };
  if (mark.outcome === 'EXEMPT') return { text: 'EX', muted: true };
  if (mark.obtained === null || mark.obtained === undefined) return { text: '-', muted: true };
  return { text: String(toNumber(mark.obtained)) };
}

function formatEvaluationMark(
  row: TabulationRow,
  subjectId: string,
  evaluationType: string,
): { text: string; muted?: boolean; absent?: boolean } {
  const mark = row.subjects[subjectId];
  if (!mark) return { text: '-', muted: true };
  if (mark.outcome === 'ABSENT') return { text: 'AB', absent: true };
  if (mark.outcome === 'EXEMPT') return { text: 'EX', muted: true };
  const evaluation = (mark.evaluations ?? []).find((entry) => entry.type === evaluationType);
  if (!evaluation || evaluation.obtained === null || evaluation.obtained === undefined) {
    return { text: '-', muted: true };
  }
  return { text: String(toNumber(evaluation.obtained)) };
}

function cellContent(row: TabulationRow, column: Column, s: NoticeStyles): ReactNode {
  if (column.subjectId) {
    const mark = row.subjects[column.subjectId];
    if (column.kind === 'group-fm') {
      if (!mark) return <Text style={s.fullMarksText}>-</Text>;
      if (column.evaluationType) {
        const evaluation = (mark.evaluations ?? []).find(
          (entry) => entry.type === column.evaluationType,
        );
        return (
          <Text style={s.fullMarksText}>
            {evaluation ? String(toNumber(evaluation.fullMarks)) : '-'}
          </Text>
        );
      }
      return <Text style={s.fullMarksText}>{String(toNumber(mark.fullMarks))}</Text>;
    }

    const om = column.evaluationType
      ? formatEvaluationMark(row, column.subjectId, column.evaluationType)
      : formatMark(row, column.subjectId);
    if (om.absent) return <Text style={s.absentText}>{om.text}</Text>;
    if (om.muted) return <Text style={s.fullMarksText}>{om.text}</Text>;
    return <Text style={s.obtainedText}>{om.text}</Text>;
  }

  switch (column.key) {
    case 'roll':
      return <Text style={s.obtainedText}>{clip(row.rollNumber, 10)}</Text>;
    case 'name':
      return <Text style={[s.cellText, s.nameText]}>{clip(row.studentName, Math.floor(column.width / 5.2))}</Text>;
    case 'total':
      return (
        <Text>
          <Text style={s.obtainedText}>{toNumber(row.totalObtained)}</Text>
          <Text style={s.fullMarksText}>/{toNumber(row.totalFull)}</Text>
        </Text>
      );
    case 'percent':
      return <Text style={s.obtainedText}>{`${toNumber(row.percentage).toFixed(2)}%`}</Text>;
    case 'rank':
      return <Text style={s.rankText}>{row.rank ? `#${row.rank}` : '-'}</Text>;
    default:
      return <Text style={s.cellText}>-</Text>;
  }
}

function TableCell({
  column,
  children,
  header = false,
  s,
}: {
  column: Column;
  children: ReactNode;
  header?: boolean;
  s: NoticeStyles;
}) {
  const alignItems =
    column.align === 'left' ? 'flex-start' : column.align === 'right' ? 'flex-end' : 'center';
  const compact = Boolean(column.compact);
  const isGroupFm = column.kind === 'group-fm';
  const isGroupOm = column.kind === 'group-om';

  return (
    <View
      style={[
        s.cell,
        header ? s.headerCell : undefined,
        isGroupFm
          ? { borderRightColor: '#E2E8F0', borderRightWidth: 0.5 }
          : undefined,
        isGroupOm
          ? { borderRightColor: '#64748B', borderRightWidth: 0.9 }
          : undefined,
        { width: column.width, alignItems, paddingHorizontal: compact ? 2 : 4 },
      ]}
    >
      {header ? (
        <View style={{ alignItems, width: '100%' }}>
          <Text style={compact ? s.headerTextCompact : s.headerText}>{children}</Text>
          {column.subLabel ? (
            <Text style={[s.fullMarksText, { marginTop: 1, textAlign: column.align }]}>{column.subLabel}</Text>
          ) : null}
        </View>
      ) : (
        children
      )}
    </View>
  );
}

function chunkRows(rows: TabulationRow[], size: number): TabulationRow[][] {
  if (rows.length === 0) return [[]];
  // Spread the rows evenly across the pages instead of filling every page and
  // leaving a single student on the final one. Every chunk stays within `size`.
  const pageCount = Math.ceil(rows.length / size);
  const balancedSize = Math.ceil(rows.length / pageCount);
  const chunks: TabulationRow[][] = [];
  for (let index = 0; index < rows.length; index += balancedSize) {
    chunks.push(rows.slice(index, index + balancedSize));
  }
  return chunks;
}

interface EvaluationHeaderGroup {
  key: string;
  label: string;
  columns: Column[];
  width: number;
}

function evaluationLabelFromKey(groupKey: string): string {
  const type = groupKey.split(':').pop()?.toUpperCase() ?? '';
  return EVALUATION_LABELS[type] ?? (type || 'TOTAL');
}

type HeaderGroup =
  | { kind: 'plain'; column: Column }
  | {
      kind: 'subject';
      key: string;
      label: string;
      evaluations: EvaluationHeaderGroup[];
      width: number;
    };

function buildHeaderGroups(columns: Column[]): HeaderGroup[] {
  const groups: HeaderGroup[] = [];
  for (const column of columns) {
    if (column.subjectKey && column.subjectLabel && column.groupKey) {
      let subjectGroup = groups[groups.length - 1];
      if (subjectGroup?.kind !== 'subject' || subjectGroup.key !== column.subjectKey) {
        subjectGroup = {
          kind: 'subject',
          key: column.subjectKey,
          label: column.subjectLabel,
          evaluations: [],
          width: 0,
        };
        groups.push(subjectGroup);
      }

      let evaluationGroup = subjectGroup.evaluations[subjectGroup.evaluations.length - 1];
      if (!evaluationGroup || evaluationGroup.key !== column.groupKey) {
        evaluationGroup = {
          key: column.groupKey,
          label: evaluationLabelFromKey(column.groupKey),
          columns: [],
          width: 0,
        };
        subjectGroup.evaluations.push(evaluationGroup);
      }
      evaluationGroup.columns.push(column);
      evaluationGroup.width += column.width;
      subjectGroup.width += column.width;
    } else {
      groups.push({ kind: 'plain', column });
    }
  }
  return groups;
}

function NoticeBoardPage({
  data,
  columns,
  rows,
  pageNumber,
  pageCount,
  logoDataUrl,
  qrDataUrl,
  fullBrandLogoDataUrl,
  rowScale,
}: {
  data: NoticeBoardPdfData;
  columns: Column[];
  rows: TabulationRow[];
  pageNumber: number;
  pageCount: number;
  logoDataUrl?: string;
  qrDataUrl?: string;
  fullBrandLogoDataUrl?: string;
  rowScale: number;
}) {
  const school = toDocumentSchool(data.school);
  const published = data.publishedDate ? String(data.publishedDate).slice(0, 10) : '-';
  const s = sheetStyles(rowScale);
  const headerGroups = buildHeaderGroups(columns);
  const hasGroupedColumns = headerGroups.some((group) => group.kind === 'subject');

  return (
    <Page size="A4" orientation="landscape" style={s.page}>
      <BrandHeader
        school={school}
        accent={ACCENT}
        soft={SOFT}
        logoDataUrl={logoDataUrl}
        qrDataUrl={qrDataUrl}
        badges={presentBadges([
          { label: 'Run by', value: dash(data.school.trustName, '—') },
          { label: 'Board', value: dash(data.school.affiliatedBoard, '—') },
          { label: 'Reg. no.', value: dash(data.school.registrationNumber, '—') },
          optionalBadge('UDISE', data.school.udiseCode),
        ])}
      />

      <TitleBand
        title={`${data.examinationName} - ${data.className}`}
        subtitle={`Academic Year ${dash(data.academicYearName)} · Published Result Notice Board`}
        accent={ACCENT}
        soft={SOFT}
        subtitleAsPill
      />

      <View style={[s.tableHeader, hasGroupedColumns ? { minHeight: 54, alignItems: 'stretch' } : undefined]}>
        {headerGroups.map((group) => {
          if (group.kind === 'plain') {
            const column = group.column;
            return (
              <View
                key={column.key}
                style={[
                  s.cell,
                  s.headerCell,
                  {
                    width: column.width,
                    alignItems:
                      column.align === 'left'
                        ? 'flex-start'
                        : column.align === 'right'
                          ? 'flex-end'
                          : 'center',
                    justifyContent: 'center',
                    paddingHorizontal: column.compact ? 3 : 5,
                  },
                ]}
              >
                <Text style={column.compact ? s.headerTextCompact : s.headerText}>
                  {clip(column.label, Math.max(4, Math.floor(column.width / (column.compact ? 4.2 : 5.2))))}
                </Text>
              </View>
            );
          }

          return (
            <View
              key={group.key}
              style={{
                width: group.width,
                borderRightColor: '#0B5F56',
                borderRightWidth: 0.9,
              }}
            >
              <View
                style={{
                  minHeight: 18,
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: 2,
                  paddingVertical: 1,
                  borderBottomColor: '#0B5F56',
                  borderBottomWidth: 0.6,
                }}
              >
                <Text style={s.headerTextCompact}>
                  {clip(
                    group.label,
                    Math.max(4, Math.floor(group.width / (group.evaluations.length > 2 ? 3.2 : 4.2))),
                  )}
                </Text>
              </View>
              <View style={{ flexDirection: 'row' }}>
                {group.evaluations.map((evaluation, evaluationIndex) => (
                  <View
                    key={evaluation.key}
                    style={{
                      width: evaluation.width,
                      borderRightColor:
                        evaluationIndex < group.evaluations.length - 1 ? '#5FA8A0' : undefined,
                      borderRightWidth:
                        evaluationIndex < group.evaluations.length - 1 ? 0.5 : 0,
                    }}
                  >
                    <View
                      style={{
                        minHeight: 18,
                        justifyContent: 'center',
                        alignItems: 'center',
                        paddingHorizontal: 1,
                        paddingVertical: 1,
                        borderBottomColor: '#5FA8A0',
                        borderBottomWidth: 0.4,
                      }}
                    >
                      <Text style={s.headerTextCompact}>
                        {clip(
                          evaluation.label,
                          Math.max(3, Math.floor(evaluation.width / (evaluation.columns[0]?.compact ? 3.2 : 4))),
                        )}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', minHeight: 18 }}>
                      {evaluation.columns.map((column, index) => (
                        <View
                          key={column.key}
                          style={{
                            width: column.width,
                            alignItems: 'center',
                            justifyContent: 'center',
                            paddingVertical: 1,
                            borderRightColor:
                              index < evaluation.columns.length - 1 ? '#5FA8A0' : undefined,
                            borderRightWidth:
                              index < evaluation.columns.length - 1 ? 0.4 : 0,
                          }}
                        >
                          <Text style={s.headerTextCompact}>{column.label}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>

      {rows.length === 0 ? (
        <Text style={s.emptyText}>No students in the published result for this class.</Text>
      ) : (
        rows.map((row, index) => (
          <View
            key={row.studentId}
            wrap={false}
            style={[s.row, index % 2 === 1 ? s.rowAlt : undefined]}
          >
            {columns.map((column) => (
              <TableCell key={column.key} column={column} s={s}>
                {cellContent(row, column, s)}
              </TableCell>
            ))}
          </View>
        ))
      )}

      <View style={s.footer} fixed>
        <FooterTopBorder />
        <View style={s.footerRow}>
          <View style={s.footerLeftCol}>
            <Text style={s.footerLeft}>
              {`Published snapshot · Version ${data.publicationVersion} · Issued ${published}`}
            </Text>
            <Text style={s.footerLeft}>
              {`Notice board display: ${data.className} · ${data.examinationName} · ${data.academicYearName}  |  Page ${pageNumber} of ${pageCount}`}
            </Text>
          </View>
          <View style={s.footerRight}>
            <Text style={s.signatureLabel}>Principal / Authorised Officer</Text>
            <View style={s.signatureLine} />
            <Text style={s.footerNote}>Verify against the published result before display.</Text>
          </View>
          <View style={s.footerBrand}>
            <FooterBrandMark logoDataUrl={fullBrandLogoDataUrl} width={90} />
          </View>
        </View>
      </View>
    </Page>
  );
}

function NoticeBoardDocument({
  data,
  logoDataUrl,
  qrDataUrl,
  fullBrandLogoDataUrl,
}: {
  data: NoticeBoardPdfData;
  logoDataUrl?: string;
  qrDataUrl?: string;
  fullBrandLogoDataUrl?: string;
}) {
  const columns = buildColumns(data.tabulation.subjects, data.tabulation.rows);
  const { scale } = printDensity(data.tabulation.subjects.length, 0, 1);
  const rowScale = layoutScale(scale, data.tabulation.subjects.length, 8);
  const rowsPerPage = rowsPerPageFor(rowScale);
  const pages = chunkRows(data.tabulation.rows, rowsPerPage);

  return (
    <Document
      title={`${data.examinationName} - ${data.className} - ${data.academicYearName}`}
      author={data.school.name}
      subject={`${data.examinationName} published result`}
      creator="MarksMint"
    >
      {pages.map((rows, index) => (
        <NoticeBoardPage
          key={`page-${index}`}
          data={data}
          columns={columns}
          rows={rows}
          pageNumber={index + 1}
          pageCount={pages.length}
          logoDataUrl={logoDataUrl}
          qrDataUrl={qrDataUrl}
          fullBrandLogoDataUrl={fullBrandLogoDataUrl}
          rowScale={rowScale}
        />
      ))}
    </Document>
  );
}

/** Progress split: 0–40% logo / QR assets, 40–100% A4 page layout. */
export async function generateNoticeBoardPdfBlob(
  data: NoticeBoardPdfData,
  onProgress?: PdfProgressCallback,
): Promise<Blob> {
  onProgress?.(0);
  const assets = await buildDocumentAssets(
    {
      logoUrl: data.school.logoUrl,
      qrPayload: qrPayload(data),
      qrColor: ACCENT,
      qrCornerColor: THEME.qrCorner,
    },
    (percent) => onProgress?.(scalePercent(percent, SINGLE_DOC_ASSET_PERCENT)),
  );
  onProgress?.(SINGLE_DOC_ASSET_PERCENT);
  await yieldToUi();
  const blob = await pdf(
    <NoticeBoardDocument
      data={data}
      logoDataUrl={assets.logoDataUrl}
      qrDataUrl={assets.qrDataUrl}
      fullBrandLogoDataUrl={assets.fullBrandLogoDataUrl}
    />,
  ).toBlob();
  onProgress?.(100);
  await yieldToUi();
  return blob;
}

function pdfFilename(data: NoticeBoardPdfData): string {
  const slug = (value: string): string =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'result';
  return `notice-board-${slug(data.examinationName)}-${slug(data.className)}-${slug(data.academicYearName)}.pdf`;
}

export async function downloadNoticeBoardPdf(
  data: NoticeBoardPdfData,
  onProgress?: PdfProgressCallback,
): Promise<void> {
  const blob = await generateNoticeBoardPdfBlob(data, onProgress);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = pdfFilename(data);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function openNoticeBoardPdf(
  data: NoticeBoardPdfData,
  onProgress?: PdfProgressCallback,
): Promise<void> {
  const blob = await generateNoticeBoardPdfBlob(data, onProgress);
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, '_blank');
  if (!printWindow) URL.revokeObjectURL(url);
  else window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function NoticeBoardPdfPreview({
  data,
  onReady,
}: {
  data: NoticeBoardPdfData;
  onReady?: (blob: Blob) => void;
}) {
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const key = useMemo(() => JSON.stringify({
    className: data.className,
    examinationName: data.examinationName,
    academicYearName: data.academicYearName,
    publicationVersion: data.publicationVersion,
    publishedDate: data.publishedDate,
    subjects: data.tabulation.subjects.map((s) => s.id),
    rows: data.tabulation.rows.map((r) => [r.studentId, r.rollNumber, r.totalObtained, r.totalFull, r.percentage, r.rank]),
  }), [data]);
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
      const blob = await generateNoticeBoardPdfBlob(dataRef.current, (percent) => {
        if (active) setProgress(Math.round(percent * 0.7));
      });
      if (!active) return;
      onReadyRef.current?.(blob);
      const images = await pdfBlobToPageDataUrls(blob, 1.4, (percent: number) => {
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
            Generating the notice board PDF preview. Print and download will reuse this same document.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pdf-canvas bg-[#EEF2F7] p-3 sm:p-5" style={{ overflowY: 'auto', overflowX: 'hidden' }}>
      <div className="mx-auto flex w-full max-w-[1122px] flex-col gap-4">
        {pages.map((src, index) => (
          <img
            key={index}
            src={src}
            alt={`Notice board page ${index + 1}`}
            className="w-full rounded-sm bg-white shadow-[0_2px_12px_rgba(15,23,42,0.12)]"
            style={{ display: 'block' }}
          />
        ))}
      </div>
    </div>
  );
}
