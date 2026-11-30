/**
 * One smooth typeface for every printable output.
 *
 * Inter is bundled locally (public/fonts) so PDF generation and the browser
 * print windows use the same letter shapes regardless of network access.
 */

export const PRINT_FONT_FAMILY = 'Inter';

export const PRINT_FONT_FILES = {
  regular: 'Inter-Regular.ttf',
  medium: 'Inter-Medium.ttf',
  semiBold: 'Inter-SemiBold.ttf',
  bold: 'Inter-Bold.ttf',
  extraBold: 'Inter-ExtraBold.ttf',
  italic: 'Inter-Italic.ttf',
} as const;

export type PrintFontFile = (typeof PRINT_FONT_FILES)[keyof typeof PRINT_FONT_FILES];

/** Absolute URL: print windows are blank documents opened in a new tab. */
export function printFontUrl(file: PrintFontFile): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return `${origin}/fonts/${file}`;
}

export const PRINT_FONT_STACK =
  "'Inter', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/** Font smoothing shared by the HTML print sheets and their previews. */
export const PRINT_FONT_SMOOTHING = [
  'font-synthesis: none;',
  '-webkit-font-smoothing: antialiased;',
  '-moz-osx-font-smoothing: grayscale;',
  'text-rendering: optimizeLegibility;',
].join(' ');

/** @font-face rules injected into each generated print window. */
export function printFontFaceCss(): string {
  const face = (
    file: PrintFontFile,
    weight: number,
    style: 'normal' | 'italic' = 'normal',
  ): string =>
    `@font-face{font-family:'${PRINT_FONT_FAMILY}';font-style:${style};font-weight:${weight};font-display:swap;src:url('${printFontUrl(file)}') format('truetype');}`;

  return [
    face(PRINT_FONT_FILES.regular, 400),
    face(PRINT_FONT_FILES.medium, 500),
    face(PRINT_FONT_FILES.semiBold, 600),
    face(PRINT_FONT_FILES.bold, 700),
    face(PRINT_FONT_FILES.extraBold, 800),
    face(PRINT_FONT_FILES.italic, 400, 'italic'),
  ].join('');
}
