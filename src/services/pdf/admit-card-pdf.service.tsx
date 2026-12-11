/**
 * The single source of truth for the printable admit card.
 *
 * Uses @react-pdf/renderer for the preview, print and download so all three
 * outputs are identical. Every student gets one A4 portrait page.
 */

import { Document, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import { useEffect, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import type { AdmitCardBundle, AdmitCardStudent } from '../../types/domain.js';
import { PRINT_THEMES } from '../../constants/print-themes.js';
import { admitCardQrPayload } from './admit-card-qr.js';
import { PDF_FONT_BOLD } from './print-fonts.js';
import { chromeScale, densityScale, layoutScale as contentLayoutScale } from './print-density.js';
import {
  SINGLE_DOC_ASSET_PERCENT,
  mapWithConcurrency,
  scalePercent,
  yieldToUi,
  type PdfProgressCallback,
} from './pdf-progress.js';
import { pdfBlobToPageDataUrls } from './pdf-page-images.js';
import {
  BrandHeader,
  ColorLegendNote,
  FooterBand,
  InfoGrid,
  SectionTitle,
  SignatureRow,
  SUBJECT_TONES,
  TitleBand,
  buildDocumentAssets,
  clip,
  dash,
  docStyles,
  downloadPdfBlob,
  formatDocumentDate,
  formatDocumentTime,
  optionalBadge,
  pdfSafeName,
  pdfScale,
  presentBadges,
  scalePdfStyle,
  printPdfBlob,

  type DocumentAssets,
} from './pdf-shared.js';

export interface AdmitCardPdfData {
  bundle: AdmitCardBundle;
  student: AdmitCardStudent;
}

/** Printable admit cards use the sky palette (never red or pink). */
const THEME = PRINT_THEMES.admitCard;
const ACCENT = THEME.primary;
const SOFT = THEME.soft;
const CORNER = THEME.qrCorner;

const INSTRUCTIONS: { lead: string; rest: string; alert?: boolean }[] = [
  { lead: 'Carry this card', rest: ' — entry without it is not permitted.' },
  { lead: 'Bring your own pens', rest: ' and required stationery.' },
  { lead: 'Reach the examination hall', rest: ' 30 minutes early.' },
  { lead: 'Mobile phones and electronic devices are prohibited.', rest: '', alert: true },
  { lead: 'Wear the prescribed school uniform.', rest: '' },
];

type ScheduleItem = AdmitCardBundle['schedule'][number];

function groupScheduleBySubject(schedule: ScheduleItem[]) {
  const groups = new Map<string, {
    name: string;
    code: string | null;
    optional: boolean;
    countInAggregate: boolean;
    items: ScheduleItem[];
  }>();
  for (const item of schedule) {
    const group = groups.get(item.subjectId) ?? {
      name: item.subjectName,
      code: item.subjectCode,
      optional: item.isOptional,
      countInAggregate: Boolean(item.countInAggregate),
      items: [],
    };
    group.items.push(item);
    groups.set(item.subjectId, group);
  }
  const rank = (group: { optional: boolean; countInAggregate: boolean }) =>
    !group.optional ? 0 : group.countInAggregate ? 1 : 2;
  return [...groups.entries()]
    .map(([subjectId, group]) => ({ subjectId, ...group }))
    .sort((a, b) => rank(a) - rank(b));
}

function evaluationLabel(value: ScheduleItem['evaluationType']): string {
  if (value === 'WRITTEN') return 'Written';
  if (value === 'ORAL') return 'Oral';
  if (value === 'PRACTICAL') return 'Practical';
  if (value === 'THEORY') return 'Theory';
  if (value === 'INTERNAL') return 'Internal';
  return 'Evaluation';
}

async function assetsFor(
  data: AdmitCardPdfData,
  onProgress?: PdfProgressCallback,
): Promise<DocumentAssets> {
  const assets = await buildDocumentAssets(
    {
      qrPayload: admitCardQrPayload(data),
      qrColor: ACCENT,
      qrCornerColor: CORNER,
    },
    onProgress,
  );
  // Never fall back to the decorative matrix on an admit card: the QR must be
  // the candidate's real, scannable payload in both the preview and the PDF.
  if (!assets.qrDataUrl) {
    throw new Error(`Could not generate the QR code for ${data.student.fullName}.`);
  }
  return assets;
}

function scheduleFor(data: AdmitCardPdfData) {
  const { bundle, student } = data;
  return bundle.schedule.filter(
    (item) => !item.isOptional || student.optedInSubjectIds.includes(item.subjectId),
  );
}

/**
 * Sparse cards get bigger type and roomier blocks so a short schedule uses the
 * A4 sheet well instead of leaving a large empty gap before the signatures.
 * Full schedules stay at the compact 1× layout so nothing spills to page 2.
 */
function layoutScale(data: AdmitCardPdfData): number {
  const schedule = scheduleFor(data);
  const evaluations = schedule.length;
  const subjects = groupScheduleBySubject(schedule).length;
  const scale = densityScale(evaluations);
  // A short list of subjects with a middling number of evaluations still has
  // room to breathe, so do not drop straight to the compact tier.
  if (evaluations >= 11 && evaluations <= 14 && subjects <= 3) return 1.08;
  return scale;
}

function AdmitCardPage({ data, assets }: { data: AdmitCardPdfData; assets: DocumentAssets }) {
  const { bundle, student } = data;
  const schedule = scheduleFor(data);
  const totalMarks = schedule.reduce((sum, item) => sum + Number(item.fullMarks || 0), 0);
  const contentScale = layoutScale(data);
  // Keep the candidate block and page chrome near base size; the exam schedule
  // is the part that benefits from the extra space.
  const scale = chromeScale(contentScale);
  // A short schedule gets roomier cards and instruction rows, not larger type.
  const cardLayout = contentLayoutScale(contentScale, schedule.length, 8);
  const s = useMemo(
    () => ({
      ...styles,
      photoBox: scalePdfStyle(styles.photoBox, scale, ['width', 'height', 'marginRight']),
      photo: scalePdfStyle(styles.photo, scale, ['width', 'height']),
      photoTag: scalePdfStyle(styles.photoTag, scale, ['paddingVertical']),
      photoTagText: scalePdfStyle(styles.photoTagText, scale, ['fontSize']),
      photoInitial: scalePdfStyle(styles.photoInitial, scale, ['fontSize']),
      table: scalePdfStyle(styles.table, scale, ['borderRadius']),
      emptyCell: scalePdfStyle(styles.emptyCell, cardLayout, ['padding']),
      subjectCard: scalePdfStyle(styles.subjectCard, cardLayout, [
        'paddingVertical',
        'paddingHorizontal',
        'marginBottom',
        'borderRadius',
      ]),
      subjectCardTitle: scalePdfStyle(styles.subjectCardTitle, scale, ['fontSize']),
      subjectCardTotal: scalePdfStyle(styles.subjectCardTotal, scale, ['fontSize']),
      subjectCardCode: scalePdfStyle(styles.subjectCardCode, scale, ['fontSize']),
      evaluationBlock: scalePdfStyle(styles.evaluationBlock, cardLayout, ['paddingTop']),
      evaluationBlockDivider: scalePdfStyle(styles.evaluationBlockDivider, cardLayout, ['paddingLeft']),
      evaluationBadge: scalePdfStyle(styles.evaluationBadge, cardLayout, [
        'paddingHorizontal',
        'paddingVertical',
        'marginRight',
      ]),
      evaluationBadgeText: scalePdfStyle(styles.evaluationBadgeText, scale, ['fontSize']),
      evaluationMarks: scalePdfStyle(styles.evaluationMarks, scale, ['fontSize']),
      evaluationWhen: scalePdfStyle(styles.evaluationWhen, scale, ['fontSize']),
      scheduleTotalRow: scalePdfStyle(styles.scheduleTotalRow, cardLayout, [
        'paddingVertical',
        'paddingHorizontal',
        'borderRadius',
      ]),
      scheduleTotalLabel: scalePdfStyle(styles.scheduleTotalLabel, scale, ['fontSize']),
      scheduleTotalValue: scalePdfStyle(styles.scheduleTotalValue, scale, ['fontSize']),
      instructions: scalePdfStyle(styles.instructions, cardLayout, [
        'paddingVertical',
        'paddingHorizontal',
        'borderRadius',
      ]),
      instructionItem: scalePdfStyle(styles.instructionItem, cardLayout, [
        'minHeight',
        'paddingRight',
        'marginBottom',
      ]),
      instructionNumber: scalePdfStyle(styles.instructionNumber, cardLayout, [
        'width',
        'height',
        'marginRight',
      ]),
      instructionNumberText: scalePdfStyle(styles.instructionNumberText, scale, ['fontSize']),
      instructionText: scalePdfStyle(styles.instructionText, scale, ['fontSize']),
    }),
    [cardLayout, scale],
  );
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
      <View style={[docStyles.bottomBar, { backgroundColor: CORNER }]} />

      <BrandHeader
        school={{
          name: bundle.school.name,
          branchName: bundle.school.branchName,
          motto: bundle.school.motto,
          address: bundle.school.address,
          trustName: bundle.school.trustName,
          registrationNumber: bundle.school.registrationNumber,
          udiseCode: bundle.school.udiseCode,
        }}
        accent={ACCENT}
        soft={SOFT}
        qrDataUrl={assets.qrDataUrl}
        scale={scale}
        badges={presentBadges([
          { label: 'Reg. no.', value: dash(bundle.school.registrationNumber, '—') },
          { label: 'Run by', value: dash(bundle.school.trustName, '—') },
          optionalBadge('UDISE', bundle.school.udiseCode),
        ])}
      />

      <TitleBand
        title={bundle.examination.name}
        subtitle={`Session ${bundle.academicYear.name}   ·   Examination schedule`}
        accent={ACCENT}
        soft={SOFT}
        badge="ADMIT CARD"
        badgeColor={CORNER}
        scale={scale}
      />

      <SectionTitle title="CANDIDATE DETAILS" accent={ACCENT} scale={scale} />
      <View style={s.candidateRow}>
        {student.photoDataUrl ? (
          <View style={s.photoBox}>
            <Image src={student.photoDataUrl} style={s.photo} />
            <View style={[s.photoTag, { backgroundColor: ACCENT }]}>
              <Text style={s.photoTagText}>PHOTO</Text>
            </View>
          </View>
        ) : null}
        <View style={s.candidateInfo}>
          <InfoGrid
            scale={scale}
            items={[
              { label: 'Full name', value: student.fullName, maxChars: 26 },
              { label: 'Class', value: bundle.class.className, maxChars: 20 },
              { label: 'Roll number', value: dash(student.rollNumber), maxChars: 12 },
              { label: 'Parent / guardian', value: dash(student.guardianName), maxChars: 24 },
              { label: 'Date of birth', value: formatDocumentDate(student.dateOfBirth), maxChars: 16 },
              {
                label: 'Address',
                value: dash(student.address, dash(bundle.school.address)),
                maxChars: 24,
              },
            ]}
          />
        </View>
      </View>

      <SectionTitle
        title="EXAMINATION SCHEDULE"
        accent={ACCENT}
        scale={scale}
        right={`${groupScheduleBySubject(schedule).length} subjects · ${schedule.length} evaluations`}
      />
      {schedule.length === 0 ? (
        <View style={s.table}>
          <Text style={s.emptyCell}>Subject schedule is not configured yet.</Text>
        </View>
      ) : (
        <>
          <View style={s.scheduleGrid}>
            {groupScheduleBySubject(schedule).map((group) => {
              const subjectMarks = group.items.reduce(
                (sum, item) => sum + Number(item.fullMarks || 0),
                0,
              );
              const detailsFor = (item: ScheduleItem) => ({
                examDate: item.schedule?.examDate
                  ? `${formatDocumentDate(item.schedule.examDate)} (${dayjs(
                      item.schedule.examDate,
                    ).format('ddd')})`
                  : 'TBA',
                time:
                  item.schedule?.startTime || item.schedule?.endTime
                    ? `${formatDocumentTime(item.schedule.startTime)} – ${formatDocumentTime(
                        item.schedule.endTime,
                      )}`
                    : '—',
              });
              const cardTone = group.optional
                ? group.countInAggregate
                  ? s.optionalCountedCard
                  : s.optionalExcludedCard
                : undefined;
              const titleTone = group.optional
                ? group.countInAggregate
                  ? s.optionalCountedTitle
                  : s.optionalExcludedTitle
                : undefined;

              return (
                <View key={group.subjectId} style={[s.subjectCard, cardTone]} wrap={false}>
                  <View style={s.subjectCardHead}>
                    <Text style={[s.subjectCardTitle, titleTone]}>
                      {clip(group.name, Math.round(28 / scale))}
                    </Text>
                    {group.code ? <Text style={s.subjectCardCode}>{group.code}</Text> : null}
                    <Text style={s.subjectCardTotal}>{subjectMarks} marks</Text>
                  </View>
                  <View style={s.evaluationPair}>
                    {group.items.map((item, itemIndex) => {
                      const { examDate, time } = detailsFor(item);
                      return (
                        <View
                          key={item.id}
                          style={[
                            s.evaluationBlock,
                            itemIndex > 0 ? s.evaluationBlockDivider : undefined,
                          ]}
                        >
                          <View style={s.evaluationBadge}>
                            <Text style={s.evaluationBadgeText}>
                              {evaluationLabel(item.evaluationType)}
                            </Text>
                          </View>
                          <Text style={s.evaluationMarks}>{item.fullMarks} marks</Text>
                          <Text style={s.evaluationWhen}>{examDate}</Text>
                          <Text style={s.evaluationWhen}>{time}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
          <View style={s.scheduleTotalRow}>
            <Text style={s.scheduleTotalLabel}>TOTAL MARKS</Text>
            <Text style={s.scheduleTotalValue}>{totalMarks}</Text>
          </View>
        </>
      )}

      <ColorLegendNote scale={scale} />

      <SectionTitle
        title="IMPORTANT INSTRUCTIONS"
        accent={ACCENT}
        scale={scale}
        right="Read before the exam"
      />
      <View style={s.instructions}>
        {INSTRUCTIONS.map((instruction, index) => {
          const badgeColor = instruction.alert ? '#B45309' : ACCENT;
          return (
            <View key={`${index}-${instruction.lead}`} style={s.instructionItem} wrap={false}>
              <View style={[s.instructionNumber, { backgroundColor: badgeColor }]}>
                <Text style={s.instructionNumberText}>{index + 1}</Text>
              </View>
              <Text style={s.instructionText}>
                <Text
                  style={[
                    s.instructionLead,
                    { color: instruction.alert ? '#92400E' : '#0F172A' },
                  ]}
                >
                  {instruction.lead}
                </Text>
                {instruction.rest}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={s.bottomSpacer} />
      <View wrap={false}>
        <SignatureRow
          scale={scale}
          items={[
            { label: "Student's signature" },
            { label: 'Class teacher' },
            {
              label: 'Principal',
              imageUrl: bundle.issuedBy.signatureDataUrl,
              name: bundle.issuedBy.fullName,
            },
          ]}
        />

        <FooterBand
          accent={CORNER}
          soft={THEME.softest}
          scale={scale}
          logoDataUrl={assets.fullBrandLogoDataUrl}
          lines={[
            `ISSUED ${formatDocumentDate(bundle.generatedAt)}`,
            'Carry this card to the examination hall · Keep it legible until the last paper.',
          ]}
        />
      </View>
    </Page>
  );
}

export function AdmitCardDocument({
  data,
  assets = {},
}: {
  data: AdmitCardPdfData;
  assets?: DocumentAssets;
}) {
  return (
    <Document
      title={`Admit card - ${data.student.fullName}`}
      author={data.bundle.school.name}
      subject={`${data.bundle.examination.name} - ${data.bundle.class.className}`}
      creator="MarksMint"
    >
      <AdmitCardPage data={data} assets={assets} />
    </Document>
  );
}

export function AdmitCardPdfPreview({ data }: { data: AdmitCardPdfData }) {
  const dataRef = useRef(data);
  dataRef.current = data;
  const key = useMemo(
    () =>
      JSON.stringify([
        data.student.id,
        data.bundle.examination.id,
        data.student.photoDataUrl ? 'photo' : '',
        data.bundle.school.logoKey ?? '',
      ]),
    [data],
  );

  const [pages, setPages] = useState<string[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let active = true;
    setPages([]);
    setError(null);
    setProgress(0);

    void (async () => {
      const blob = await generateAdmitCardPdfBlob(dataRef.current, (percent) => {
        if (active) setProgress(Math.round(percent * 0.7));
      });
      if (!active) return;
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
            alt={`Admit card page ${index + 1}`}
            loading="lazy"
            className="w-full rounded-sm bg-white shadow-[0_2px_12px_rgba(15,23,42,0.12)]"
            style={{ display: 'block' }}
          />
        ))}
      </div>
    </div>
  );
}

export async function generateAdmitCardPdfBlob(
  data: AdmitCardPdfData,
  onProgress?: PdfProgressCallback,
): Promise<Blob> {
  onProgress?.(0);
  const assets = await assetsFor(data, (percent) =>
    onProgress?.(scalePercent(percent, SINGLE_DOC_ASSET_PERCENT)),
  );
  onProgress?.(SINGLE_DOC_ASSET_PERCENT);
  await yieldToUi();
  const blob = await pdf(<AdmitCardDocument data={data} assets={assets} />).toBlob();
  onProgress?.(100);
  await yieldToUi();
  return blob;
}

export function admitCardFilename(data: AdmitCardPdfData): string {
  return `admit-card-${pdfSafeName(`${data.student.rollNumber ?? 'roll'}-${data.student.fullName}`)}.pdf`;
}

export async function downloadAdmitCardPdf(
  data: AdmitCardPdfData,
  onProgress?: PdfProgressCallback,
): Promise<void> {
  downloadPdfBlob(
    await generateAdmitCardPdfBlob(data, onProgress),
    admitCardFilename(data),
  );
}

export async function printAdmitCardPdf(
  data: AdmitCardPdfData,
  onProgress?: PdfProgressCallback,
): Promise<void> {
  printPdfBlob(await generateAdmitCardPdfBlob(data, onProgress), admitCardFilename(data));
}

/* ------------------------------------------------------------------ */
/* Bulk document (one A4 page per student)                            */
/* ------------------------------------------------------------------ */

export function AllAdmitCardsDocument({
  items,
  assets,
}: {
  items: AdmitCardPdfData[];
  assets: DocumentAssets[];
}) {
  return (
    <Document title="Admit cards" author={items[0]?.bundle.school.name} creator="MarksMint">
      {items.map((item, index) => (
        <AdmitCardPage
          key={`${item.student.id}-${index}`}
          data={item}
          assets={assets[index] ?? {}}
        />
      ))}
    </Document>
  );
}

export type AdmitCardProgressCallback = (percent: number) => void;

const QR_PROGRESS_SHARE = 60;
const PDF_PROGRESS_SHARE = 10;

/** PDF-only flows (download/open) report 0–100 by scaling this total. */
export const ALL_ADMIT_CARDS_PDF_PROGRESS_TOTAL = QR_PROGRESS_SHARE + PDF_PROGRESS_SHARE;

/** Progress is split: 0–60% QR assets, 60–70% PDF build, 70–100% page rendering (caller). */
export async function generateAllAdmitCardsPdfBlob(
  items: AdmitCardPdfData[],
  onProgress?: AdmitCardProgressCallback,
): Promise<Blob> {
  onProgress?.(0);
  const assets = await mapWithConcurrency(
    items,
    6,
    (item) => assetsFor(item),
    (completed) =>
      onProgress?.(
        scalePercent((completed / Math.max(1, items.length)) * 100, QR_PROGRESS_SHARE),
      ),
  );

  onProgress?.(QR_PROGRESS_SHARE);
  await yieldToUi();
  const blob = await pdf(<AllAdmitCardsDocument items={items} assets={assets} />).toBlob();
  onProgress?.(QR_PROGRESS_SHARE + PDF_PROGRESS_SHARE);
  await yieldToUi();
  return blob;
}

export async function downloadAllAdmitCardsPdf(
  items: AdmitCardPdfData[],
  onProgress?: AdmitCardProgressCallback,
): Promise<void> {
  downloadPdfBlob(
    await generateAllAdmitCardsPdfBlob(items, onProgress),
    'marksmint-admit-cards.pdf',
  );
}

export async function printAllAdmitCardsPdf(
  items: AdmitCardPdfData[],
  onProgress?: AdmitCardProgressCallback,
): Promise<void> {
  printPdfBlob(
    await generateAllAdmitCardsPdfBlob(items, onProgress),
    'marksmint-admit-cards.pdf',
  );
}

const styles = StyleSheet.create({
  bottomSpacer: {
    flexGrow: 1,
    minHeight: 0,
  },
  candidateRow: {
    flexDirection: 'row',
  },
  photoBox: {
    position: 'relative',
    width: 62,
    height: 76,
    borderWidth: 0.8,
    borderColor: THEME.border,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoTag: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 2,
  },
  photoTagText: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 5.5,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  photo: {
    width: 60,
    height: 74,
    objectFit: 'cover',
  },
  photoInitial: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 22,
  },
  candidateInfo: {
    flex: 1,
  },
  table: {
    borderWidth: 0.8,
    borderColor: ACCENT,
    borderRadius: 6,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: 0.5,
    borderBottomColor: '#E2E8F0',
  },
  tableHeader: {
    backgroundColor: ACCENT,
    borderBottomWidth: 0,
  },
  altRow: {
    backgroundColor: '#F8FAFC',
  },
  totalRow: {
    backgroundColor: SOFT,
    borderBottomWidth: 0,
    borderTopWidth: 1,
    borderTopColor: CORNER,
  },
  headCell: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7,
    letterSpacing: 0.5,
    paddingVertical: 6,
    paddingHorizontal: 5,
  },
  cell: {
    paddingVertical: 5,
    paddingHorizontal: 5,
    fontSize: 8,
    color: '#334155',
    textAlign: 'left',
  },
  subjectName: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 8.2,
    color: '#0F172A',
  },
  subjectMeta: {
    fontSize: 6.3,
    color: ACCENT,
    marginTop: 1,
  },
  marksCell: {
    fontFamily: PDF_FONT_BOLD,
    color: CORNER,
    textAlign: 'right',
  },
  totalLabel: {
    fontFamily: PDF_FONT_BOLD,
    color: THEME.deep,
    fontSize: 7.5,
    textAlign: 'right',
  },
  totalValue: {
    fontFamily: PDF_FONT_BOLD,
    color: CORNER,
    textAlign: 'right',
  },
  emptyCell: {
    padding: 14,
    textAlign: 'center',
    color: '#64748B',
    fontSize: 8.5,
  },
  scheduleGrid: {
    flexDirection: 'column',
  },
  subjectCard: {
    width: '100%',
    borderWidth: 0.7,
    borderColor: SUBJECT_TONES.compulsory.border,
    borderRadius: 5,
    backgroundColor: SUBJECT_TONES.compulsory.softOdd,
    paddingVertical: 3,
    paddingHorizontal: 6,
    marginBottom: 2,
  },
  optionalCountedCard: {
    backgroundColor: SUBJECT_TONES.counted.softOdd,
    borderColor: SUBJECT_TONES.counted.border,
  },
  optionalExcludedCard: {
    backgroundColor: SUBJECT_TONES.excluded.softOdd,
    borderColor: SUBJECT_TONES.excluded.border,
  },
  optionalCountedTitle: {
    color: SUBJECT_TONES.counted.color,
  },
  optionalExcludedTitle: {
    color: SUBJECT_TONES.excluded.color,
  },
  subjectCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subjectCardTitle: {
    flexShrink: 0,
    fontFamily: PDF_FONT_BOLD,
    fontSize: 8,
    color: SUBJECT_TONES.compulsory.color,
  },
  subjectCardTotal: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.4,
    color: CORNER,
  },
  subjectCardCode: {
    marginLeft: 6,
    marginRight: 'auto',
    fontSize: 6,
    color: '#64748B',
  },
  evaluationPair: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 1,
  },
  evaluationBlock: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingTop: 2,
    borderTopWidth: 0.5,
    borderTopColor: '#E2E8F0',
  },
  evaluationBlockDivider: {
    borderLeftWidth: 0.5,
    borderLeftColor: '#E2E8F0',
    paddingLeft: 5,
  },
  evaluationBadge: {
    backgroundColor: SOFT,
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 2,
    marginRight: 5,
  },
  evaluationBadgeText: {
    color: THEME.deep,
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6,
  },
  evaluationMarks: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.6,
    color: CORNER,
    marginRight: 5,
  },
  evaluationWhen: {
    fontSize: 6.2,
    color: '#475569',
    marginRight: 3,
  },
  scheduleTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 0.7,
    borderColor: CORNER,
    borderRadius: 4,
    backgroundColor: SOFT,
    paddingVertical: 5,
    paddingHorizontal: 7,
    marginTop: 1,
  },
  scheduleTotalLabel: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7,
    color: THEME.deep,
  },
  scheduleTotalValue: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 8,
    color: CORNER,
  },
  instructions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 0.7,
    borderColor: THEME.border,
    borderLeftWidth: 2,
    borderLeftColor: ACCENT,
    borderRadius: 5,
    backgroundColor: '#F8FAFC',
    paddingVertical: 4,
    paddingHorizontal: 7,
  },
  instructionItem: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 12,
    paddingRight: 8,
    marginBottom: 1,
  },
  instructionNumber: {
    width: 12,
    height: 12,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  instructionNumberText: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.5,
  },
  instructionLead: {
    fontFamily: PDF_FONT_BOLD,
  },
  instructionText: {
    flex: 1,
    color: '#475569',
    fontSize: 7.1,
    lineHeight: 1.2,
  },
});
