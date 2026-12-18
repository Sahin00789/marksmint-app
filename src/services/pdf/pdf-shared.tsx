/**
 * Shared building blocks for the printable MarksMint documents.
 *
 * Both the marksheet and the admit card are rendered with
 * @react-pdf/renderer from a single component tree, so the on-screen preview,
 * the browser print action and the downloaded PDF can never drift apart.
 * Every page is a real A4 portrait page.
 */

import {
  Circle,
  Defs,
  Image,
  LinearGradient,
  Path,
  Rect,
  Stop,
  StyleSheet,
  Svg,
  Text,
  View,
} from '@react-pdf/renderer';
import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { PDF_FONT, PDF_FONT_BOLD, PDF_FONT_HEAVY, PDF_FONT_ITALIC } from './print-fonts.js';
import { createQrDataUrl } from './qr-code.js';
import type { PdfProgressCallback } from './pdf-progress.js';
import { normalizeBranchName } from '../../utils/school-branch.js';
import {
  MARKS_MINT_COLORS,
  MARKS_MINT_LOGO_TRIMMED_PATH,
  MARKS_MINT_MARK_PATH,
  MARKS_MINT_NAME,
  MARKS_MINT_TAGLINE,
} from '../../constants/brand.js';

/** Scale point-based PDF values (one decimal place) without mutating shared styles. */
export function pdfScale(value: number, scale = 1): number {
  return Math.round(value * scale * 10) / 10;
}

/** Return a copy of a PDF style with selected numeric keys scaled. */
export function scalePdfStyle<T extends object>(
  style: T,
  scale: number,
  keys: (keyof T & string)[],
): T {
  const next = { ...style } as Record<string, unknown>;
  for (const key of keys) {
    const value = next[key];
    if (typeof value === 'number') next[key] = pdfScale(value, scale);
  }
  return next as T;
}

/**
 * Muted subject tones shared by the marksheet and the admit card.
 * Optional-but-counted stays close to compulsory; optional-excluded uses a
 * distinct plum hue. All three stay within the premium ink/slate/teal family.
 */
export const SUBJECT_TONES = {
  compulsory: {
    color: '#2F3E52',
    softEven: '#FFFFFF',
    softOdd: '#EDF1F6',
    border: '#CBD5E1',
  },
  counted: {
    color: '#3A6B7B',
    softEven: '#F4F9FA',
    softOdd: '#E2EEF1',
    border: '#B9D6DE',
  },
  excluded: {
    color: '#6B5B8A',
    softEven: '#F6F3FA',
    softOdd: '#EAE4F2',
    border: '#D5CBE5',
  },
} as const;

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export interface DocumentSchool {
  name: string;
  branchName?: string | null;
  motto?: string | null;
  logoUrl?: string | null;
  address?: string | null;
  trustName?: string | null;
  affiliatedBoard?: string | null;
  registrationNumber?: string | null;
  udiseCode?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  slug?: string | null;
}

export interface DocumentAssets {
  logoDataUrl?: string;
  photoDataUrl?: string;
  qrDataUrl?: string;
  /** MarksMint symbol; the wordmark beside it is live PDF text. */
  brandLogoDataUrl?: string;
  /** Trimmed full MarksMint lockup used by the printable footer cards. */
  fullBrandLogoDataUrl?: string;
}

export interface AssetInput {
  logoUrl?: string | null;
  photoUrl?: string | null;
  qrPayload?: string;
  qrColor?: string;
  qrCornerColor?: string;
}

export interface BadgeItem {
  label: string;
  value: string;
}

export interface InfoItem {
  label: string;
  value: string;
  wide?: boolean;
  /** Optional explicit width, e.g. '46%', for a fixed two-row identity grid. */
  width?: string;
  maxChars?: number;
}

export interface MetricItem {
  label: string;
  value: string;
  color: string;
  soft: string;
}

export interface SignatureItem {
  label: string;
  imageUrl?: string | null;
  name?: string | null;
}

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                 */
/* ------------------------------------------------------------------ */

export function clip(value: string | null | undefined, maxChars: number): string {
  const safe = String(value ?? '').trim();
  if (safe.length <= maxChars) return safe;
  return `${safe.slice(0, Math.max(1, maxChars - 1))}…`;
}

export function dash(value: string | null | undefined, fallback = '—'): string {
  const safe = String(value ?? '').trim();
  return safe || fallback;
}

/** A badge that disappears entirely when the underlying value is unavailable. */
export function optionalBadge(
  label: string,
  value: string | null | undefined,
): BadgeItem | null {
  const safe = String(value ?? '').trim();
  return safe ? { label, value: safe } : null;
}

/** Drop absent optional badges before passing them to the PDF header. */
export function presentBadges(badges: Array<BadgeItem | null | undefined>): BadgeItem[] {
  return badges.filter((badge): badge is BadgeItem => badge !== null && badge !== undefined);
}

export function initials(value: string, fallback = 'MM'): string {
  return (
    value
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') ||
    fallback
  );
}

export function formatDocumentDate(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('DD MMM YYYY') : String(value);
}

export function formatDocumentTime(value: string | null | undefined): string {
  if (!value) return '—';
  const [hourText, minuteText] = String(value).split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return String(value);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

export function formatExamWindow(start: string | null | undefined, end: string | null | undefined): string {
  const from = formatDocumentDate(start);
  const to = formatDocumentDate(end);
  return from === to ? from : `${from} – ${to}`;
}

/* ------------------------------------------------------------------ */
/* Async image assets (logos / QR codes)                              */
/* ------------------------------------------------------------------ */

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image data'));
    reader.readAsDataURL(blob);
  });
}

async function remoteImageToDataUrl(url: string): Promise<string | undefined> {
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) return undefined;
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) return undefined;
    return await blobToDataUrl(blob);
  } catch {
    // A missing/blocked logo must never break document generation.
    return undefined;
  }
}

/** The MarksMint symbol is static, so it is fetched once per session. */
let brandLogoPromise: Promise<string | undefined> | null = null;

function loadBrandLogo(): Promise<string | undefined> {
  if (!brandLogoPromise) {
    brandLogoPromise = remoteImageToDataUrl(MARKS_MINT_MARK_PATH);
  }
  return brandLogoPromise;
}

/** The full lockup is static too, so reuse the in-flight fetch across documents. */
let fullBrandLogoPromise: Promise<string | undefined> | null = null;

function loadFullBrandLogo(): Promise<string | undefined> {
  if (!fullBrandLogoPromise) {
    fullBrandLogoPromise = remoteImageToDataUrl(MARKS_MINT_LOGO_TRIMMED_PATH);
  }
  return fullBrandLogoPromise;
}

export async function buildDocumentAssets(
  input: AssetInput,
  onProgress?: PdfProgressCallback,
): Promise<DocumentAssets> {
  const total =
    Number(Boolean(input.logoUrl)) +
    Number(Boolean(input.photoUrl)) +
    Number(Boolean(input.qrPayload));
  let completed = 0;
  const track = <T,>(job: Promise<T>): Promise<T> =>
    job.finally(() => {
      completed += 1;
      if (total > 0) onProgress?.(Math.round((completed / total) * 100));
    });

  const [logoDataUrl, photoDataUrl, qrDataUrl, brandLogoDataUrl, fullBrandLogoDataUrl] =
    await Promise.all([
      input.logoUrl ? track(remoteImageToDataUrl(input.logoUrl)) : Promise.resolve(undefined),
      input.photoUrl ? track(remoteImageToDataUrl(input.photoUrl)) : Promise.resolve(undefined),
      input.qrPayload
        ? track(
            createQrDataUrl(
              input.qrPayload,
              input.qrColor ?? '#2F3E52',
              input.qrCornerColor ?? '#3A6B7B',
            ),
          )
        : Promise.resolve(undefined),
      loadBrandLogo(),
      loadFullBrandLogo(),
    ]);
  return { logoDataUrl, photoDataUrl, qrDataUrl, brandLogoDataUrl, fullBrandLogoDataUrl };
}

/** Preview hook: the PDF viewer re-renders once the optional images are ready. */
export function useDocumentAssets(input: AssetInput): DocumentAssets {
  const key = useMemo(
    () =>
      JSON.stringify([
        input.logoUrl ?? '',
        input.photoUrl ?? '',
        input.qrPayload ?? '',
        input.qrColor ?? '',
        input.qrCornerColor ?? '',
      ]),
    [input.logoUrl, input.photoUrl, input.qrPayload, input.qrColor, input.qrCornerColor],
  );
  const [assets, setAssets] = useState<DocumentAssets>({});

  useEffect(() => {
    let active = true;
    setAssets({});
    void buildDocumentAssets(JSON.parse(key) as AssetInput).then((next) => {
      if (active) setAssets(next);
    });
    return () => {
      active = false;
    };
  }, [key]);

  return assets;
}

/* ------------------------------------------------------------------ */
/* Download / open helpers                                            */
/* ------------------------------------------------------------------ */

export function downloadPdfBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Send a generated PDF straight to the browser's print dialog.
 *
 * The PDF is loaded into a hidden same-origin iframe and printed there, so the
 * user never leaves the page or gets an extra tab. Keeping the iframe mounted
 * until the dialog closes gives the browser time to finish the print job. If a
 * browser refuses scripted printing, fall back to opening the PDF in a tab
 * (and to a download when that is blocked too).
 */
export function printPdfBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('tabindex', '-1');
  iframe.style.position = 'fixed';
  iframe.style.left = '0';
  iframe.style.top = '0';
  iframe.style.width = '1px';
  // Firefox/Safari need a visible (but transparent) frame to initialise the
  // PDF viewer; Chrome is happy with the same off-screen box.
  iframe.style.height = '100px';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.border = '0';

  let settled = false;
  let safetyTimer = 0;
  const revokeLater = () =>
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);

  const fallback = () => {
    if (settled) return;
    settled = true;
    window.clearTimeout(safetyTimer);
    iframe.remove();
    const target = window.open(url, '_blank');
    if (!target) downloadPdfBlob(blob, filename);
    revokeLater();
  };

  iframe.onload = () => {
    // Chrome fires load when the PDF viewer attaches, not when the page has
    // painted; wait long enough or the first sheet can be blank.
    window.setTimeout(() => {
      if (settled) return;
      try {
        const frameWindow = iframe.contentWindow;
        if (!frameWindow) throw new Error('PDF frame is unavailable');
        // The dialog can block this script; clear the safety net first so it
        // cannot tear the frame down while the user is still printing.
        window.clearTimeout(safetyTimer);
        frameWindow.focus();
        frameWindow.print();
        settled = true;
        // Leave the frame mounted while the print dialog is open, then clean up.
        window.setTimeout(() => {
          iframe.remove();
          URL.revokeObjectURL(url);
        }, 60_000);
      } catch {
        fallback();
      }
    }, 700);
  };

  iframe.onerror = fallback;
  // Some browsers never fire load for an embedded PDF; never leave the user
  // with a silent click.
  safetyTimer = window.setTimeout(fallback, 8_000);
  iframe.src = url;
  document.body.appendChild(iframe);
}

export function pdfSafeName(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'document'
  );
}

/* ------------------------------------------------------------------ */
/* Reusable visual blocks                                             */
/* ------------------------------------------------------------------ */

/** Small map-pin used at the start of the school address line. */
function LocationPin({ color, cutout }: { color: string; cutout: string }) {
  return (
    <Svg width={7} height={8.4} viewBox="0 0 12 14">
      <Path
        d="M6 0.6C3.35 0.6 1.2 2.75 1.2 5.4c0 3.35 4.8 8 4.8 8s4.8-4.65 4.8-8C10.8 2.75 8.65 0.6 6 0.6Z"
        fill={color}
      />
      <Circle cx={6} cy={5.3} r={1.9} fill={cutout} />
    </Svg>
  );
}

/** Print-safe branch label: light fill and dark ink survive monochrome printing. */
export function BrandBranchChip({
  branchName,
  scale = 1,
}: {
  branchName?: string | null;
  scale?: number;
}) {
  const label = normalizeBranchName(branchName);
  if (!label) return null;
  const scaled = (value: number) => pdfScale(value, scale);
  return (
    <View
      style={[
        s.branchChip,
        {
          paddingHorizontal: scaled(4),
          paddingVertical: scaled(1),
          borderRadius: scaled(7),
          top: scaled(-1.4),
        },
      ]}
    >
      <Text style={[s.branchChipText, { fontSize: scaled(6.8) }]}>
        {clip(label, Math.round(36 / scale))}
      </Text>
    </View>
  );
}

export function BrandHeader({
  school,
  accent,
  soft,
  badges = [],
  logoDataUrl,
  qrDataUrl,
  qrLabel,
  scale = 1,
}: {
  school: DocumentSchool;
  accent: string;
  soft: string;
  badges?: BadgeItem[];
  logoDataUrl?: string;
  qrDataUrl?: string;
  /** Small text shown below the QR (e.g. the encoded payload). */
  qrLabel?: string;
  scale?: number;
}) {
  const qrSize = Math.round(64 * Math.min(scale, 1.3));
  const scaled = (value: number) => pdfScale(value, scale);
  const qrBoxWidth = qrSize + 2;
  return (
    <View style={[s.brand, { backgroundColor: accent }]}>
      <View style={s.brandPatternCircleLg} />
      <View style={s.brandPatternCircleSm} />
      <View style={s.brandPatternDot} />
      <View style={s.brandPatternRing} />
      <View style={s.brandPatternDotTwo} />
      {logoDataUrl ? (
        <View style={s.brandSide}>
          <Image src={logoDataUrl} style={[s.logo, { width: scaled(46), height: scaled(46) }]} />
        </View>
      ) : null}

      <View style={s.brandMain}>
        <View style={s.schoolNameRow}>
          <Text style={[s.schoolName, { fontSize: scaled(16) }]}>
            {clip(school.name.toUpperCase(), Math.round(48 / scale))}
          </Text>
          <BrandBranchChip branchName={school.branchName} scale={scale} />
        </View>
        {school.motto ? (
          <View style={[s.mottoStrip, { backgroundColor: soft }]}>
            <Text style={[s.mottoQuote, { color: accent, fontSize: scaled(7) }]}>“</Text>
            <Text style={[s.mottoText, { color: accent, fontSize: scaled(7.6) }]}>
              {clip(school.motto, Math.round(90 / scale))}
            </Text>
            <Text style={[s.mottoQuote, { color: accent, fontSize: scaled(7) }]}>”</Text>
          </View>
        ) : null}
        {school.address ? (
          <View style={s.addressStrip}>
            <View style={s.addressPin}>
              <LocationPin color={soft} cutout={accent} />
            </View>
            <Text style={[s.addressText, { color: soft, fontSize: scaled(7.1) }]}>
              {clip(school.address, Math.round(160 / scale))}
            </Text>
          </View>
        ) : null}
        {badges.length > 0 ? (
          <View style={[s.badgeRow, { marginTop: scaled(6) }]}>
            {badges.map((badge) => (
              <View
                key={badge.label}
                style={[
                  s.badge,
                  {
                    borderColor: soft,
                    paddingHorizontal: scaled(5),
                    paddingVertical: scaled(2),
                  },
                ]}
              >
                <Text style={[s.badgeLabel, { color: accent, fontSize: scaled(5.7) }]}>
                  {clip(badge.label, 10)}
                </Text>
                <Text style={[s.badgeValue, { fontSize: scaled(6.4) }]}>
                  {clip(badge.value, Math.round(44 / scale))}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {qrDataUrl ? (
        <View style={[s.qrBox, { width: qrBoxWidth, marginLeft: 0 }]}>
          <View style={[s.qrFrame, { borderColor: soft, padding: 0 }]}>
            <Image src={qrDataUrl} style={[s.qr, { width: qrSize, height: qrSize }]} />
          </View>
          {qrLabel ? (
            <Text style={[s.qrLabel, { width: qrBoxWidth, fontSize: scaled(3.6) }]}>
              {qrLabel}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function TitleBand({
  title,
  subtitle,
  accent,
  soft,
  badge,
  badgeColor,
  subtitleAsPill,
  scale = 1,
}: {
  title: string;
  subtitle?: string;
  accent: string;
  soft: string;
  badge?: string;
  badgeColor?: string;
  subtitleAsPill?: boolean;
  scale?: number;
}) {
  const scaled = (value: number) => pdfScale(value, scale);
  return (
    <View
      style={[
        s.titleBand,
        {
          backgroundColor: soft,
          borderColor: accent,
          paddingHorizontal: scaled(12),
          paddingVertical: scaled(8),
          marginTop: scaled(10),
        },
      ]}
    >
      <View style={s.titleRow}>
        <Text style={[s.titleText, { color: accent, fontSize: scaled(12) }]}>
          {clip(title, Math.round(64 / scale))}
        </Text>
        {subtitleAsPill && subtitle ? (
          <View
            style={[
              s.titlePill,
              {
                borderColor: accent,
                paddingHorizontal: scaled(9),
                paddingVertical: scaled(3),
              },
            ]}
          >
            <Text style={[s.titlePillText, { color: accent, fontSize: scaled(7.4) }]}>
              {clip(subtitle, Math.round(52 / scale))}
            </Text>
          </View>
        ) : null}
        {badge ? (
          <View
            style={[
              s.titleBadge,
              {
                backgroundColor: badgeColor ?? accent,
                paddingHorizontal: scaled(9),
                paddingVertical: scaled(3),
              },
            ]}
          >
            <Text style={[s.titleBadgeText, { fontSize: scaled(8) }]}>{clip(badge, 18)}</Text>
          </View>
        ) : null}
      </View>
      {subtitle && !subtitleAsPill ? (
        <Text style={[s.titleSubtitle, { fontSize: scaled(8), marginTop: scaled(3) }]}>
          {clip(subtitle, Math.round(100 / scale))}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionTitle({
  title,
  right,
  accent,
  scale = 1,
}: {
  title: string;
  right?: string;
  accent: string;
  scale?: number;
}) {
  const scaled = (value: number) => pdfScale(value, scale);
  return (
    <View style={[s.sectionTitle, { marginTop: scaled(7), marginBottom: scaled(4) }]}>
      <View style={[s.sectionBar, { backgroundColor: accent, height: scaled(11) }]} />
      <Text style={[s.sectionText, { color: accent, fontSize: scaled(9) }]}>{title}</Text>
      {right ? (
        <Text style={[s.sectionRight, { fontSize: scaled(7.5) }]}>
          {clip(right, Math.round(30 / scale))}
        </Text>
      ) : null}
    </View>
  );
}

/** Single-line legend with rounded colour swatches for every subject type. */
export function ColorLegendNote({ scale = 1 }: { scale?: number }) {
  const scaled = (value: number) => pdfScale(value, Math.min(scale, 1.2));
  return (
    <View style={[s.colorNote, { marginTop: scaled(4), flexWrap: scale > 1.15 ? 'wrap' : 'nowrap' }]}>
      <Text style={[s.colorNoteText, { fontSize: scaled(6.6) }]}>NOTE — </Text>
      <View
        style={[
          s.colorNoteSwatch,
          { backgroundColor: SUBJECT_TONES.compulsory.color, width: scaled(7), height: scaled(7) },
        ]}
      />
      <Text style={[s.colorNoteText, { fontSize: scaled(6.6) }]}>compulsory subjects</Text>
      <Text style={[s.colorNoteText, { fontSize: scaled(6.6) }]}>   ·   </Text>
      <View
        style={[
          s.colorNoteSwatch,
          { backgroundColor: SUBJECT_TONES.counted.color, width: scaled(7), height: scaled(7) },
        ]}
      />
      <Text style={[s.colorNoteText, { fontSize: scaled(6.6) }]}>
        optional subjects counted in aggregate
      </Text>
      <Text style={[s.colorNoteText, { fontSize: scaled(6.6) }]}>   ·   </Text>
      <View
        style={[
          s.colorNoteSwatch,
          { backgroundColor: SUBJECT_TONES.excluded.color, width: scaled(7), height: scaled(7) },
        ]}
      />
      <Text style={[s.colorNoteText, { fontSize: scaled(6.6) }]}>
        optional subjects not counted in aggregate
      </Text>
    </View>
  );
}

export function InfoGrid({ items, scale = 1 }: { items: InfoItem[]; scale?: number }) {
  const scaled = (value: number) => pdfScale(value, scale);
  return (
    <View style={s.infoGrid}>
      {items.map((item, index) => (
        <View
          key={`${item.label}-${index}`}
          style={[
            s.infoItem,
            {
              width: item.width ?? (item.wide ? '66.66%' : '33.33%'),
              paddingHorizontal: scaled(9),
              paddingVertical: scaled(9),
              minHeight: scaled(39),
            },
          ]}
        >
          <Text style={[s.infoLabel, { fontSize: scaled(6), marginBottom: scaled(2) }]}>
            {clip(item.label.toUpperCase(), Math.round(20 / scale))}
          </Text>
          <Text style={[s.infoValue, { fontSize: scaled(9.5) }]}>
            {clip(
              item.value,
              Math.round((item.maxChars ?? (item.wide ? 78 : 34)) / scale),
            )}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function MetricStrip({ items, scale = 1 }: { items: MetricItem[]; scale?: number }) {
  const scaled = (value: number) => pdfScale(value, scale);
  return (
    <View style={[s.metricRow, { marginTop: scaled(10) }]}>
      {items.map((item) => (
        <View
          key={item.label}
          style={[
            s.metric,
            {
              backgroundColor: item.soft,
              borderColor: item.color,
              paddingVertical: scaled(6),
              marginRight: scaled(5),
            },
          ]}
        >
          <Text style={[s.metricLabel, { color: item.color, fontSize: scaled(6) }]}>
            {clip(item.label.toUpperCase(), Math.round(14 / scale))}
          </Text>
          <Text style={[s.metricValue, { color: item.color, fontSize: scaled(11.5) }]}>
            {clip(item.value, Math.round(13 / scale))}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function SignatureRow({ items, scale = 1 }: { items: SignatureItem[]; scale?: number }) {
  const scaled = (value: number) => pdfScale(value, scale);
  return (
    <View style={[s.signatureRow, { marginTop: scaled(4) }]}>
      {items.map((item) => (
        <View key={item.label} style={[s.signature, { marginRight: scaled(18) }]}>
          <View style={[s.signatureArea, { height: scaled(30) }]}>
            {item.imageUrl ? (
              <Image
                src={item.imageUrl}
                style={[s.signatureImage, { height: scaled(28), maxWidth: scaled(130) }]}
              />
            ) : item.name ? (
              <Text style={[s.signatureName, { fontSize: scaled(9), marginBottom: scaled(2) }]}>
                {clip(item.name, Math.round(28 / scale))}
              </Text>
            ) : null}
          </View>
          <View style={[s.signatureLine, { borderBottomWidth: scaled(0.8) }]} />
          <Text
            style={[
              s.signatureLabel,
              { fontSize: scaled(6.5), marginTop: scaled(3) },
            ]}
          >
            {item.label.toUpperCase()}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Hairline gradient rule that caps every printable footer card. */
export function FooterTopBorder({ height = 2 }: { height?: number }) {
  return (
    <Svg
      width="100%"
      height={height}
      viewBox="0 0 100 2"
      preserveAspectRatio="none"
      style={{ position: 'absolute', top: 0, left: 0 }}
    >
      <Defs>
        <LinearGradient id="footerTopGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor={MARKS_MINT_COLORS.navy} stopOpacity={0.15} />
          <Stop offset="30%" stopColor={MARKS_MINT_COLORS.navy} stopOpacity={0.9} />
          <Stop offset="70%" stopColor={MARKS_MINT_COLORS.teal} stopOpacity={0.9} />
          <Stop offset="100%" stopColor={MARKS_MINT_COLORS.teal} stopOpacity={0.15} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={100} height={2} fill="url(#footerTopGradient)" />
    </Svg>
  );
}

/** Trimmed full MarksMint lockup used at the right edge of footer cards. */
export function FooterBrandMark({
  logoDataUrl,
  width = 90,
}: {
  logoDataUrl?: string;
  width?: number;
}) {
  if (!logoDataUrl) return null;
  return (
    <Image
      src={logoDataUrl}
      style={{
        // The trimmed lockup is 645 x 185, so keep its native aspect ratio.
        width,
        height: (width * 185) / 645,
        objectFit: 'contain',
        flexShrink: 0,
      }}
    />
  );
}

export function FooterBand({
  lines,
  accent,
  soft,
  scale = 1,
  logoDataUrl,
  logoWidth = 90,
}: {
  lines: string[];
  accent: string;
  soft: string;
  scale?: number;
  logoDataUrl?: string;
  logoWidth?: number;
}) {
  const scaled = (value: number) => pdfScale(value, Math.min(scale, 1.2));
  const textLines = lines.filter(Boolean);

  if (logoDataUrl) {
    return (
      <View
        wrap={false}
        style={{
          width: '100%',
          backgroundColor: '#FFFFFF',
          marginTop: scaled(6),
        }}
      >
        <FooterTopBorder />
        <View
          style={{
            width: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            paddingTop: scaled(9),
          }}
        >
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: scaled(12) }}>
            {textLines.map((line, index) => (
              <Text
                key={`${index}-${line}`}
                style={[
                  s.footerText,
                  {
                    fontSize: scaled(index === 0 ? 6.8 : 6.2),
                    lineHeight: 1.45,
                    color: index === 0 ? '#1E293B' : '#475569',
                    textAlign: 'left',
                  },
                ]}
              >
                {clip(line, Math.round(300 / scale))}
              </Text>
            ))}
          </View>
          <FooterBrandMark logoDataUrl={logoDataUrl} width={logoWidth} />
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        s.footer,
        {
          backgroundColor: soft,
          borderColor: accent,
          paddingHorizontal: scaled(10),
          paddingVertical: scaled(6),
          marginTop: scaled(8),
        },
      ]}
    >
      {textLines.map((line) => (
        <Text key={line} style={[s.footerText, { fontSize: scaled(6.6) }]}>
          {clip(line, Math.round(300 / scale))}
        </Text>
      ))}
    </View>
  );
}

/**
 * MarksMint lockup at the foot of the white A4 sheet: the local symbol beside
 * a live, dual-colour wordmark.
 *
 * Only the symbol is raster; "MarksMint" is real PDF text in Inter ExtraBold,
 * so it stays smooth and legible at both the full 100pt and compact sizes.
 * Printable documents pin it over a reserved bottom strip so every page,
 * including overflow pages, carries the brand at a predictable position.
 */
export function BrandFooterLogo({
  logoDataUrl,
  width = 100,
  bottom = 8,
  position = 'flow',
}: {
  logoDataUrl?: string;
  /** Overall lockup width in points; every part scales from this. */
  width?: number;
  /** Bottom offset for the absolutely positioned variant (notice board). */
  bottom?: number;
  /**
   * `absolute` repeats the lockup at the foot of every page; the page reserves
   * matching bottom padding. `flow` keeps it in the document body.
   */
  position?: 'flow' | 'absolute';
}) {
  const scale = width / 100;
  const iconSize = 26 * scale;
  const showTagline = width >= 80;

  const lockup = (
    <View style={s.brandFooterLockup}>
      {logoDataUrl ? (
        <Image
          src={logoDataUrl}
          style={{ width: iconSize, height: iconSize, objectFit: 'contain' }}
        />
      ) : null}
      {logoDataUrl ? <View style={{ width: 4.5 * scale }} /> : null}
      <View style={s.brandFooterText}>
        <Text
          style={{
            fontFamily: PDF_FONT_HEAVY,
            fontSize: 14 * scale,
            lineHeight: 1,
            letterSpacing: -0.2 * scale,
          }}
        >
          <Text style={{ color: MARKS_MINT_COLORS.navy }}>{MARKS_MINT_NAME.first}</Text>
          <Text style={{ color: MARKS_MINT_COLORS.teal }}>{MARKS_MINT_NAME.second}</Text>
        </Text>
        {showTagline ? (
          <Text
            style={{
              fontFamily: PDF_FONT_BOLD,
              fontSize: 3.2 * scale,
              lineHeight: 1,
              letterSpacing: 0.9 * scale,
              color: MARKS_MINT_COLORS.tagline,
              marginTop: 1.5 * scale,
            }}
          >
            {MARKS_MINT_TAGLINE}
          </Text>
        ) : null}
      </View>
    </View>
  );

  if (position === 'absolute') {
    return (
      <View style={[s.brandFooterAbsolute, { bottom }]} fixed>
        {lockup}
      </View>
    );
  }
  return (
    <View style={s.brandFooterFlow} wrap={false}>
      {lockup}
    </View>
  );
}

export const docStyles = StyleSheet.create({
  page: {
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontFamily: PDF_FONT,
    fontSize: 8,
    paddingTop: 30,
    // Documents that pin the brand at the foot override this with a matching
    // reserve, so the fixed lockup never overlaps flowing content.
    paddingBottom: 0,
    paddingHorizontal: 26,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: 7,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '100%',
    height: 7,
  },
  watermarkCircle: {
    position: 'absolute',
    borderRadius: 500,
    opacity: 0.45,
  },
});

const s = StyleSheet.create({
  brand: {
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  brandPatternCircleLg: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    opacity: 0.08,
    top: -45,
    right: 70,
  },
  brandPatternCircleSm: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    opacity: 0.1,
    bottom: -24,
    left: 58,
  },
  brandPatternDot: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    opacity: 0.06,
    top: 10,
    right: 210,
  },
  brandPatternRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    opacity: 0.07,
    top: 18,
    left: 180,
  },
  brandPatternDotTwo: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    opacity: 0.08,
    bottom: 14,
    right: 160,
  },
  brandSide: {
    width: 52,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 46,
    height: 46,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    objectFit: 'contain',
    padding: 3,
  },
  monogram: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 17,
  },
  brandMain: {
    flex: 1,
    minWidth: 0,
  },
  schoolNameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: 0,
  },
  schoolName: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_HEAVY,
    fontSize: 16,
    letterSpacing: 0.4,
    minWidth: 0,
  },
  branchChip: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    borderWidth: 0.6,
    alignSelf: 'center',
    position: 'relative',
    marginLeft: 4,
    marginBottom: 0,
  },
  branchChipText: {
    color: '#312E81',
    fontFamily: PDF_FONT_BOLD,
  },
  mottoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    marginTop: 1,
    marginBottom: 2,
  },
  mottoQuote: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7,
    lineHeight: 1,
  },
  mottoText: {
    fontFamily: PDF_FONT_ITALIC,
    fontSize: 7.6,
    lineHeight: 1.1,
    marginHorizontal: 2,
  },
  addressStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  addressPin: {
    width: 8,
    height: 8.9,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  addressText: {
    flex: 1,
    fontSize: 7.1,
    lineHeight: 1.25,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 0.7,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginRight: 4,
    marginBottom: 3,
    maxWidth: 168,
  },
  badgeLabel: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 5.7,
    marginRight: 3,
  },
  badgeValue: {
    color: '#0F172A',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.4,
    lineHeight: 1.25,
  },
  qrBox: {
    width: 62,
    marginLeft: 8,
    alignItems: 'center',
  },
  qrFrame: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderRadius: 4,
    padding: 2,
  },
  qr: {
    width: 52,
    height: 52,
  },
  qrLabel: {
    marginTop: 2,
    color: '#E2E8F0',
    fontSize: 3.8,
    lineHeight: 1.25,
    textAlign: 'center',
  },
  titleBand: {
    borderWidth: 0.8,
    borderRadius: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleText: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 12,
    letterSpacing: 1,
  },
  titleSubtitle: {
    color: '#475569',
    fontSize: 8,
    marginTop: 3,
  },
  titleBadge: {
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  titleBadgeText: {
    color: '#FFFFFF',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 8,
  },
  titlePill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 0.7,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  titlePillText: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 7.4,
    letterSpacing: 0.2,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
    marginBottom: 4,
  },
  sectionBar: {
    width: 3,
    height: 11,
    borderRadius: 2,
    marginRight: 6,
  },
  sectionText: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 9,
    letterSpacing: 0.7,
  },
  sectionRight: {
    marginLeft: 'auto',
    color: '#64748B',
    fontSize: 7.5,
  },
  colorNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'nowrap',
    marginTop: 4,
  },
  colorNoteText: {
    color: '#475569',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.6,
    letterSpacing: 0.2,
  },
  colorNoteSwatch: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginHorizontal: 3,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 0.7,
    borderColor: '#E2E8F0',
    borderRadius: 7,
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
  },
  infoItem: {
    paddingHorizontal: 9,
    paddingVertical: 9,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#E2E8F0',
    minHeight: 39,
  },
  infoLabel: {
    color: '#64748B',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  infoValue: {
    color: '#0F172A',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 9.5,
  },
  metricRow: {
    flexDirection: 'row',
    marginTop: 10,
  },
  metric: {
    flex: 1,
    borderWidth: 0.7,
    borderRadius: 6,
    paddingVertical: 6,
    marginRight: 5,
    alignItems: 'center',
  },
  metricLabel: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6,
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  metricValue: {
    fontFamily: PDF_FONT_BOLD,
    fontSize: 11.5,
  },
  signatureRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  signature: {
    flex: 1,
    marginRight: 18,
  },
  signatureArea: {
    height: 30,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  signatureImage: {
    height: 28,
    maxWidth: 130,
    objectFit: 'contain',
  },
  signatureName: {
    color: '#334155',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 9,
    marginBottom: 2,
  },
  signatureLine: {
    borderBottomWidth: 0.8,
    borderBottomColor: '#64748B',
  },
  signatureLabel: {
    color: '#475569',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.5,
    letterSpacing: 0.6,
    textAlign: 'center',
    marginTop: 3,
  },
  footer: {
    borderWidth: 0.7,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 8,
  },
  footerText: {
    color: '#334155',
    fontFamily: PDF_FONT_BOLD,
    fontSize: 6.6,
    textAlign: 'center',
    lineHeight: 1.5,
  },
  brandFooterLockup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandFooterText: {
    flexDirection: 'column',
    justifyContent: 'center',
  },
  brandFooterFlow: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  brandFooterAbsolute: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});
