/**
 * MarksMint brand primitives shared by the app shell and printable documents.
 *
 * The brand is drawn as the local symbol plus live dual-colour text. Keeping
 * the wordmark as text means it stays vector-sharp in PDFs and HTML print
 * windows at every size, instead of being limited by a raster logo.
 */

/** Icon-only symbol, cropped from the source lockup for crisp small usage. */
export const MARKS_MINT_MARK_PATH = '/branding/marksmint-mark.png';

/** Source lockup kept for reference and non-rendered brand assets. */
export const MARKS_MINT_LOGO_PATH = '/branding/marksmint-logo.png';

/** Lockup cropped to its ink bounds for the printable footer cards. */
export const MARKS_MINT_LOGO_TRIMMED_PATH = '/branding/marksmint-logo-trimmed.png';

/** Dual-colour wordmark: "Marks" in navy, "Mint" in teal. */
export const MARKS_MINT_NAME = {
  first: 'Marks',
  second: 'Mint',
} as const;

export const MARKS_MINT_COLORS = {
  navy: '#003873',
  teal: '#01A29E',
  navyOnDark: '#FFFFFF',
  tealOnDark: '#2DD4BF',
  tagline: '#64748B',
  taglineOnDark: 'rgba(153, 246, 228, 0.78)',
} as const;

export const MARKS_MINT_TAGLINE = 'ACADEMIC RECORDS';

export const MARKS_MINT_FONT_STACK =
  "'Inter', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/**
 * Absolute URL for a locally served asset. Standalone print windows are
 * written into `about:blank`, so relative paths would resolve against the
 * wrong base; this keeps the logo visible in the printed document.
 */
export function absoluteBrandAssetUrl(path: string): string {
  if (/^(?:https?:|data:|blob:)/i.test(path)) return path;
  if (typeof window === 'undefined') return path;
  return new URL(path, window.location.origin).href;
}

/** Absolute icon-only source for `<img>` tags. */
export function marksMintMarkSrc(): string {
  return absoluteBrandAssetUrl(MARKS_MINT_MARK_PATH);
}

export interface MarksMintLockupOptions {
  /** Total lockup height in millimetres; the wordmark scales from this. */
  heightMm?: number;
  /** Override the automatic tagline visibility (shown from 10mm upwards). */
  tagline?: boolean;
  /** Light text for dark surfaces; dark text for white paper. */
  tone?: 'light' | 'dark';
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Self-contained icon + wordmark markup for standalone print windows.
 *
 * Sizing is expressed inline so the lockup is identical in the modal preview
 * and the printed sheet without relying on per-document stylesheet rules.
 */
export function marksMintLockupHtml(
  className = '',
  options: MarksMintLockupOptions = {},
): string {
  const height = Math.max(4, options.heightMm ?? 8);
  const dark = options.tone === 'dark';
  const showTagline = options.tagline ?? height >= 10;
  const gap = height * 0.16;
  const wordSize = height * 0.56;
  const taglineSize = height * 0.135;
  const taglineGap = height * 0.07;
  const taglineSpacing = height * 0.13;
  const firstColor = dark ? MARKS_MINT_COLORS.navyOnDark : MARKS_MINT_COLORS.navy;
  const secondColor = dark ? MARKS_MINT_COLORS.tealOnDark : MARKS_MINT_COLORS.teal;
  const taglineColor = dark ? MARKS_MINT_COLORS.taglineOnDark : MARKS_MINT_COLORS.tagline;
  const classes = ['mm-brand', className].filter(Boolean).join(' ');
  const src = escapeHtmlAttribute(marksMintMarkSrc());
  const mm = (value: number) => `${Math.round(value * 100) / 100}mm`;

  return (
    `<span class="${classes}" role="img" aria-label="MarksMint academic records" ` +
    `style="display:inline-flex;align-items:center;gap:${mm(gap)};height:${mm(height)};width:auto;` +
    `vertical-align:middle;font-family:${MARKS_MINT_FONT_STACK};font-synthesis:none;` +
    `-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;` +
    `line-height:1;white-space:nowrap;">` +
    `<img src="${src}" alt="" aria-hidden="true" ` +
    `style="height:100%;width:auto;display:block;object-fit:contain;" />` +
    `<span style="display:flex;flex-direction:column;justify-content:center;line-height:1;min-width:0;">` +
    `<span style="font-size:${mm(wordSize)};line-height:1;font-weight:700;letter-spacing:-0.012em;white-space:nowrap;">` +
    `<span style="color:${firstColor}">${MARKS_MINT_NAME.first}</span>` +
    `<span style="color:${secondColor}">${MARKS_MINT_NAME.second}</span>` +
    `</span>` +
    (showTagline
      ? `<span style="margin-top:${mm(taglineGap)};font-size:${mm(taglineSize)};line-height:1;` +
        `font-weight:700;letter-spacing:${mm(taglineSpacing)};color:${taglineColor};white-space:nowrap;">` +
        `${MARKS_MINT_TAGLINE}</span>`
      : '') +
    `</span>` +
    `</span>`
  );
}
