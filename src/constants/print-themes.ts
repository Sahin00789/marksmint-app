/**
 * Premium colour identities for the printable documents.
 *
 * Every printable uses a three-colour strategy: a dark anchor (`deep`/`ink`),
 * one main accent (`primary`) and one secondary accent (`qrCorner`, exposed as
 * `--print-accent`). Soft tints are derived from those two accents so a mixed
 * stack of printouts still scans at a glance. Red, rose, pink, coral and
 * crimson tones are deliberately excluded; semantic result badges live in the
 * marksheet service.
 */

export interface PrintTheme {
  /** Stable id used in generated CSS variable names and diagnostics. */
  id: string;
  /** Human-readable palette name. */
  label: string;
  /** Main accent used for headings, bars and table headers. */
  primary: string;
  /** Dark anchor for banners, ink and gradients. */
  deep: string;
  /** Light tint of the main accent for highlighted rows and cards. */
  soft: string;
  /** Near-white tint for page/card surfaces. */
  softest: string;
  /** Hairline border derived from the accents. */
  border: string;
  /** Dark heading ink derived from the anchor colour. */
  ink: string;
  /** Readable text on a dark primary/deep banner. */
  onDark: string;
  /** Secondary accent used for QR corners and highlight details. */
  qrCorner: string;
}

export const PRINT_THEMES = {
  marksheet: {
    id: 'marksheet',
    label: 'Midnight Cobalt',
    primary: '#2E4E8F',
    deep: '#16233D',
    soft: '#E9EFF9',
    softest: '#F6F8FC',
    border: '#C6D3E8',
    ink: '#16233D',
    onDark: '#DCE6F8',
    qrCorner: '#4D6FA8',
  },
  admitCard: {
    id: 'admit-card',
    label: 'Ocean Teal',
    primary: '#1C6B7A',
    deep: '#103541',
    soft: '#E6F2F4',
    softest: '#F4FAFB',
    border: '#BEDAE0',
    ink: '#103541',
    onDark: '#D5EDF1',
    qrCorner: '#2B7FA1',
  },
  noticeBoard: {
    id: 'notice-board',
    label: 'Forest Sage',
    primary: '#2F6B55',
    deep: '#173329',
    soft: '#E7F1EB',
    softest: '#F5FAF7',
    border: '#C1DACD',
    ink: '#173329',
    onDark: '#D9EDE2',
    qrCorner: '#5C8F74',
  },
  hallPlan: {
    id: 'hall-plan',
    label: 'Plum Slate',
    primary: '#674A78',
    deep: '#2E2238',
    soft: '#F0EAF4',
    softest: '#F9F6FB',
    border: '#D7C9E0',
    ink: '#2E2238',
    onDark: '#EADFF1',
    qrCorner: '#8A6E9C',
  },
  evaluationSchedule: {
    id: 'evaluation-schedule',
    label: 'Graphite Indigo',
    primary: '#4A518C',
    deep: '#232636',
    soft: '#ECEEF7',
    softest: '#F7F8FC',
    border: '#CBCFE3',
    ink: '#232636',
    onDark: '#DEE1F2',
    qrCorner: '#6E74AD',
  },
  benchSticker: {
    id: 'bench-sticker',
    label: 'Deep Emerald',
    primary: '#236B54',
    deep: '#123027',
    soft: '#E6F2ED',
    softest: '#F4FAF7',
    border: '#BDD9CC',
    ink: '#123027',
    onDark: '#D6EDE2',
    qrCorner: '#3F9074',
  },
  idCard: {
    id: 'id-card',
    label: 'Midnight Azure',
    primary: '#1F3A5F',
    deep: '#0B1F33',
    soft: '#E4F3F7',
    softest: '#F5FAFC',
    border: '#A8D4DE',
    ink: '#142238',
    onDark: '#D6EFF5',
    qrCorner: '#0E7490',
  },
} as const satisfies Record<string, PrintTheme>;

export type PrintThemeKey = keyof typeof PRINT_THEMES;

/** CSS variables shared by the HTML print windows and their on-screen previews. */
export function printThemeCssVars(theme: PrintTheme): string {
  return [
    ':root{',
    `--print-primary:${theme.primary};`,
    `--print-deep:${theme.deep};`,
    `--print-accent:${theme.qrCorner};`,
    `--print-soft:${theme.soft};`,
    `--print-softest:${theme.softest};`,
    `--print-border:${theme.border};`,
    `--print-ink:${theme.ink};`,
    `--print-on-dark:${theme.onDark};`,
    '}',
  ].join('');
}
