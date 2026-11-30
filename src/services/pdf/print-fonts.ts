/**
 * Registers the bundled Inter weights with @react-pdf/renderer.
 *
 * Importing this module (done once via pdf-shared) makes the family available
 * to every PDF document. Using the local TTF files keeps previews, downloads
 * and browser print output identical and independent of Google Fonts.
 */

import { Font } from '@react-pdf/renderer';
import {
  PRINT_FONT_FILES,
  printFontUrl,
} from '../../constants/print-fonts.js';

export const PDF_FONT = 'Inter';
export const PDF_FONT_MEDIUM = 'InterMedium';
export const PDF_FONT_SEMI = 'InterSemiBold';
export const PDF_FONT_BOLD = 'InterBold';
export const PDF_FONT_HEAVY = 'InterExtraBold';
export const PDF_FONT_ITALIC = 'InterItalic';

Font.register({ family: PDF_FONT, src: printFontUrl(PRINT_FONT_FILES.regular) });
Font.register({ family: PDF_FONT_MEDIUM, src: printFontUrl(PRINT_FONT_FILES.medium) });
Font.register({ family: PDF_FONT_SEMI, src: printFontUrl(PRINT_FONT_FILES.semiBold) });
Font.register({ family: PDF_FONT_BOLD, src: printFontUrl(PRINT_FONT_FILES.bold) });
Font.register({ family: PDF_FONT_HEAVY, src: printFontUrl(PRINT_FONT_FILES.extraBold) });
Font.register({
  family: PDF_FONT_ITALIC,
  src: printFontUrl(PRINT_FONT_FILES.italic),
  fontStyle: 'italic',
});
