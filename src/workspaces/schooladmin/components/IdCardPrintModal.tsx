import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import QRCodeStyling from 'qr-code-styling';
import { IdCard, Printer } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { Modal } from '../../../components/ui/Modal.js';
import { TaskProgressLoader } from '../../../components/ui/TaskProgressLoader.js';
import {
  PRINT_FONT_SMOOTHING,
  PRINT_FONT_STACK,
  printFontFaceCss,
} from '../../../constants/print-fonts.js';
import { printIcon } from '../../../constants/print-icons.js';
import { SCHOOL_BRANCH_CHIP_CSS, schoolBranchChipHtml } from '../../../constants/school-branch-print.js';
import { PRINT_THEMES, printThemeCssVars } from '../../../constants/print-themes.js';
import { marksMintLockupHtml } from '../../../constants/brand.js';
import { schoolApi } from '../../../services/endpoints/school.api.js';
import { mapWithConcurrency } from '../../../services/pdf/pdf-progress.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import type { SchoolClass, StudentListItem } from '../../../types/domain.js';
import { formatDate } from '../../../utils/format.js';
import { monogramFontScale, schoolInitials } from '../../../utils/school-initials.js';
import { normalizeBranchName } from '../../../utils/school-branch.js';
import { sortIdCardStudents, studentInitials } from './id-card.utils.js';

export interface IdCardPrintModalProps {
  open: boolean;
  onClose: () => void;
  students: readonly StudentListItem[];
  classes: readonly SchoolClass[];
  selectedClass: string;
  academicYearName?: string | null;
}

const CARDS_PER_PAGE = 10;
const SHEET_WIDTH_MM = 297; // A4 landscape
const SHEET_HEIGHT_MM = 210;
const MM_TO_PX = 96 / 25.4;
const SHEET_WIDTH_PX = SHEET_WIDTH_MM * MM_TO_PX;
const SHEET_HEIGHT_PX = SHEET_HEIGHT_MM * MM_TO_PX;
const THEME = PRINT_THEMES.idCard;

const ID_CARD_CSS = `
${printThemeCssVars(THEME)}
.id-card, .id-card * { box-sizing: border-box; }
.id-card {
  width: 53mm; height: 84mm; border-radius: 2.2mm; overflow: hidden;
  position: relative; display: flex; flex-direction: column;
  /* Smooth geometric sans with a large x-height stays legible at 5-8pt. */
  font-family: ${PRINT_FONT_STACK}; ${PRINT_FONT_SMOOTHING}
  font-weight: 400; font-synthesis: none;
  -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
  color: var(--print-ink);
  background: linear-gradient(150deg, #ffffff 0%, var(--print-softest) 55%, var(--print-soft) 100%);
  border: 0.2mm solid var(--print-border);
  box-shadow: 0 1.8mm 4.5mm rgba(11,31,51,.20), 0 0.3mm 1mm rgba(11,31,51,.12);
  break-inside: avoid; page-break-inside: avoid;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.id-card::before {
  content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .55; z-index: 0;
  background:
    repeating-linear-gradient(45deg, transparent 0 2.4mm, rgba(31,58,95,.07) 2.4mm 2.48mm),
    repeating-linear-gradient(-45deg, transparent 0 2.4mm, rgba(31,58,95,.07) 2.4mm 2.48mm),
    radial-gradient(circle at 100% 52%, var(--print-border) 0 0.16mm, transparent 0.3mm);
  background-size: 4.8mm 4.8mm, 4.8mm 4.8mm, 3.4mm 3.4mm;
}
.id-card::after {
  content: attr(data-watermark); position: absolute; inset: 0; z-index: 0; pointer-events: none;
  display: flex; align-items: center; justify-content: center; overflow: hidden;
  color: var(--print-primary); opacity: .06; font-size: 7.5mm; font-weight: 800;
  letter-spacing: 0.6mm; white-space: nowrap; transform: rotate(-24deg);
}
.id-card > * { position: relative; z-index: 1; min-width: 0; }

.id-card__top {
  height: 4.2mm; flex: none; display: flex; align-items: center; justify-content: center;
  color: var(--print-deep); font-size: 6pt; font-weight: 600; letter-spacing: 0.12mm;
  background: linear-gradient(100deg, var(--print-border), var(--print-onDark) 55%, var(--print-border));
  border-bottom: 0.25mm solid var(--print-accent);
}
.id-card__school {
  flex: none; display: flex; gap: 1.4mm; padding: 1.1mm 1.5mm 1.1mm;
  color: #fff; overflow: hidden;
  background: linear-gradient(115deg, var(--print-deep), var(--print-primary) 68%, var(--print-primary));
  border-bottom: 0.6mm solid var(--print-border);
}
.id-card__mark {
  width: 9.5mm; height: 9.5mm; flex: none; align-self: flex-start; border-radius: 1.8mm;
  background: linear-gradient(145deg, #fff, var(--print-softest)); border: 0.3mm solid var(--print-border);
  color: var(--print-primary); font-size: 9pt; font-weight: 600; letter-spacing: -0.06mm;
  display: flex; align-items: center; justify-content: center; overflow: hidden;
}
.id-card__mark img { width: 100%; height: 100%; object-fit: contain; }
.id-card__school-info { flex: 1; min-width: 0; display: flex; flex-direction: column; text-align: center; }
.id-card__school-name {
  font-size: 8.4pt; line-height: 1.08; font-weight: 600; letter-spacing: -0.02mm;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.id-card__school-name span { color: var(--print-border); }
.id-card__branch-divider {
  flex: none; display: flex; align-items: center; justify-content: center;
  gap: 0.7mm; min-width: 0; margin: 0.3mm 0 0.45mm;
}
.id-card__branch-line {
  flex: 1 1 0; height: 0.42mm; min-width: 0;
  background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.9));
  clip-path: polygon(0 38%, 100% 0, 100% 100%, 0 62%);
}
.id-card__branch-line--right {
  background: linear-gradient(90deg, rgba(255,255,255,0.9), rgba(255,255,255,0));
  clip-path: polygon(0 0, 100% 38%, 100% 62%, 0 100%);
}
.id-card__branch-divider .school-branch-chip {
  flex: 0 1 auto; max-width: 64%; padding: 0.12mm 0.85mm;
  top: 0; vertical-align: baseline;
  font-size: 5.1pt; line-height: 1.05; letter-spacing: 0.01mm;
  border-width: 0.12mm; text-align: center;
}
.id-card__school-rule {
  height: 0.3mm; margin: 0.4mm 0 0.5mm; flex: none;
  background: linear-gradient(90deg, var(--print-border), rgba(255,255,255,.35));
}
.id-card__school-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 0.25mm 1.2mm;
  font-size: 4.8pt; font-weight: 400;
}
.id-card__meta { display: flex; justify-content: space-between; gap: 0.6mm; min-width: 0; }
.id-card__meta b { color: var(--print-border); font-size: 4.8pt; font-weight: 500; letter-spacing: 0.02mm; flex: none; }
.id-card__meta span { color: #fff; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: right; }
.id-card__school-address {
  margin-top: 0.35mm; padding-top: 0.35mm; border-top: 0.15mm solid rgba(255,255,255,.2);
  color: var(--print-border); font-size: 4.6pt; font-weight: 400; line-height: 1.15;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.id-card__school-address-icon {
  display: inline-flex; width: 1.8mm; height: 1.8mm; margin-right: 0.6mm;
  vertical-align: -0.35mm; color: var(--print-border);
}
.id-card__school-address-icon svg { width: 100%; height: 100%; display: block; }

/* Branched schools use two stacked sections: centered school identity on top,
   board / registration details below. */
.id-card__school--split {
  flex-direction: column; padding: 0.3mm 1.2mm 0.4mm; gap: 0.15mm; align-items: stretch;
}
.id-card__school-identity {
  flex: none; min-width: 0; display: grid;
  grid-template-columns: 6mm 1fr 6mm; align-items: center; gap: 1mm; text-align: center;
}
.id-card__school-identity > .id-card__mark { grid-column: 1; grid-row: 1; justify-self: center; }
.id-card__school-identity-copy { grid-column: 2; grid-row: 1; min-width: 0; }
.id-card__school--split .id-card__mark {
  width: 6mm; height: 6mm; padding: 0; border-radius: 1.2mm;
  border-width: 0.15mm; align-self: center;
}
.id-card__school--split .id-card__mark span { font-size: 4.8pt !important; }
.id-card__school--split .id-card__mark img { width: 100%; height: 100%; }
.id-card__school--split .id-card__school-name {
  font-size: 6.2pt; line-height: 1.05; text-align: center; white-space: normal;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.id-card__school--split .id-card__branch-divider { justify-content: center; margin: 0.08mm 0 0; gap: 0.3mm; }
.id-card__school--split .id-card__branch-line { flex: 0 0 3mm; }
.id-card__school--split .id-card__branch-divider .school-branch-chip {
  max-width: 100%; padding: 0.05mm 0.5mm; font-size: 4.1pt; line-height: 1.05;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.id-card__school-separator {
  flex: none; width: 100%; height: 0.15mm; margin: 0.05mm 0;
  background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.45), rgba(255,255,255,0));
}
.id-card__school-board { flex: none; min-width: 0; display: flex; flex-direction: column; gap: 0.15mm; }
.id-card__school--split .id-card__school-grid {
  grid-template-columns: 1fr 1fr; gap: 0.15mm 1.1mm; font-size: 4.5pt;
}
.id-card__school--split .id-card__meta { justify-content: space-between; gap: 0.6mm; }
.id-card__school--split .id-card__meta b { width: auto; font-size: 4.3pt; }
.id-card__school--split .id-card__meta span {
  font-size: 4.4pt; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.id-card__school--split .id-card__school-address {
  margin-top: 0.1mm; padding-top: 0.1mm; font-size: 4pt; line-height: 1.1;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.id-card__school--split .id-card__school-address-icon { width: 1.5mm; height: 1.5mm; margin-right: 0.4mm; }

.id-card__profile { display: flex; gap: 1.8mm; padding: 1mm 1.6mm 0.8mm; flex: none; min-height: 16mm; }
.id-card__photo {
  width: 13mm; height: 15.5mm; flex: none; border-radius: 1.6mm; border: 0.35mm solid var(--print-primary);
  padding: 0.45mm; background: linear-gradient(145deg, var(--print-softest), #fff); overflow: hidden;
  display: flex; align-items: center; justify-content: center;
}
.id-card__photo-inner {
  width: 100%; height: 100%; border-radius: 1mm; overflow: hidden;
  background: var(--print-softest); color: var(--print-primary); display: flex; align-items: center; justify-content: center;
  font-size: 9pt; font-weight: 600; letter-spacing: -0.02mm;
}
.id-card__photo-inner img { width: 100%; height: 100%; object-fit: cover; display: block; }
.id-card__identity { flex: 1; min-width: 0; padding-top: 0.2mm; }
.id-card__name {
  font-size: 8.6pt; font-weight: 600; line-height: 1.1; letter-spacing: -0.02mm; color: var(--print-ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-transform: none;
}
.id-card__name-line { height: 0.3mm; margin: 0.6mm 0 0.9mm; background: linear-gradient(90deg, var(--print-primary), var(--print-accent)); }
.id-card__roll-class { display: grid; grid-template-columns: 1fr 1fr; gap: 1.4mm; }
.id-card__field-label { font-size: 5pt; font-weight: 600; letter-spacing: 0.02mm; color: var(--print-primary); text-transform: none; line-height: 1.15; }
.id-card__field-value { font-size: 7.2pt; font-weight: 500; color: var(--print-ink); line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.id-card__class-pill { background: var(--print-soft); border: 0.15mm solid var(--print-border); border-radius: 1.1mm; padding: 0.6mm 0.9mm; }
.id-card__year {
  margin-top: 1mm; border-radius: 1mm; padding: 0.7mm 1mm; color: #fff;
  background: linear-gradient(95deg, var(--print-deep), var(--print-primary));
  font-size: 5.2pt; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.id-card__year-icon {
  display: inline-flex; width: 2.6mm; height: 2.6mm; margin-right: 0.6mm;
  vertical-align: -0.55mm; color: var(--print-border);
}
.id-card__year-icon svg { width: 100%; height: 100%; display: block; }

.id-card__info-grid {
  margin: 1.1mm 1.6mm 0; display: grid; grid-template-columns: 0.95fr 1.25fr; gap: 1.1mm; flex: none;
}
.id-card__info-chip {
  margin: 1mm 1.6mm 0; padding: 0.55mm 1mm; border-radius: 1.3mm; flex: none; min-height: 5mm;
  display: flex; gap: 1mm; align-items: center; background: var(--print-softest); border: 0.15mm solid var(--print-border);
}
.id-card__info-grid .id-card__info-chip { margin: 0; }
.id-card__info-icon {
  width: 3.4mm; height: 3.4mm; border-radius: 1mm; flex: none;
  color: #fff; background: linear-gradient(145deg, var(--print-primary), var(--print-deep));
  display: flex; align-items: center; justify-content: center; font-size: 5.8pt; line-height: 1;
}
.id-card__info-icon svg { width: 2.2mm; height: 2.2mm; display: block; }
.id-card__info-content { min-width: 0; flex: 1; }
.id-card__info-label {
  font-size: 4.8pt; color: var(--print-primary); font-weight: 600; letter-spacing: 0.02mm;
  text-transform: none; line-height: 1.15;
}
.id-card__info-value {
  margin-top: 0.2mm; font-size: 6.4pt; color: var(--print-ink); font-weight: 500; line-height: 1.2;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.id-card__info-dob { display: flex; align-items: baseline; justify-content: space-between; gap: 1.5mm; min-width: 0; width: 100%; }
.id-card__info-dob .id-card__info-value { flex: 0 1 auto; min-width: 0; margin-top: 0.2mm; }
.id-card__info-age {
  flex: none;
  font-size: 6pt; font-weight: 600; color: var(--print-primary); line-height: 1.2; white-space: nowrap;
}
.id-card__info-chip--multiline { align-items: flex-start; }
.id-card__info-chip--multiline .id-card__info-icon { margin-top: 0.2mm; }
.id-card__info-chip--multiline .id-card__info-value {
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  white-space: normal; overflow: hidden; font-size: 5.8pt; line-height: 1.2;
}

.id-card__mobile {
  margin: 1mm 1.3mm 0; height: 5mm; border-radius: 1.4mm; flex: none;
  display: flex; align-items: center; padding: 0 1.4mm; color: #fff;
  background: linear-gradient(100deg, var(--print-deep), var(--print-primary) 72%, var(--print-primary));
}
.id-card__mobile-icon {
  width: 3.6mm; height: 3.6mm; flex: none; margin-right: 1mm; border-radius: 50%;
  background: rgba(255,255,255,.16); color: var(--print-border);
  display: flex; align-items: center; justify-content: center;
}
.id-card__mobile-icon svg { width: 2.3mm; height: 2.3mm; display: block; }
.id-card__mobile-label { font-size: 5pt; font-weight: 600; letter-spacing: 0.02mm; border-left: 0.15mm solid var(--print-border); padding-left: 1.1mm; white-space: nowrap; }
.id-card__mobile-number { margin-left: auto; font-size: 7.6pt; font-weight: 600; letter-spacing: 0.02mm; white-space: nowrap; }

.id-card__bottom {
  display: flex; gap: 1.4mm; padding: 1.3mm 1.6mm 0.5mm;
  flex: 1 0 auto; min-height: 11mm; align-items: flex-end;
}

.id-card__school-contact {
  margin: 0 1.6mm 0.5mm; padding: 0.45mm 1mm; border-radius: 1.1mm; flex: none;
  display: flex; align-items: center; gap: 0.8mm;
  background: linear-gradient(100deg, var(--print-softest), var(--print-soft));
  border: 0.15mm solid var(--print-border); color: var(--print-primary);
  white-space: nowrap; overflow: hidden;
}
.id-card__school-contact-icon {
  width: 2.4mm; height: 2.4mm; flex: none; border-radius: 0.7mm;
  background: linear-gradient(145deg, var(--print-primary), var(--print-deep)); color: #fff;
  display: flex; align-items: center; justify-content: center;
}
.id-card__school-contact-icon svg { width: 1.6mm; height: 1.6mm; display: block; }
.id-card__school-contact-copy { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 0.8mm; }
.id-card__school-contact-label {
  font-size: 4.6pt; font-weight: 500; letter-spacing: 0.01mm; color: var(--print-primary);
}
.id-card__school-contact-number {
  font-size: 4.6pt; font-weight: 600; color: var(--print-ink);
  overflow: hidden; text-overflow: ellipsis;
}
.id-card__qr {
  width: 9mm; height: 9mm; flex: none; padding: 0.5mm; border-radius: 1.2mm;
  border: 0.3mm solid var(--print-primary); background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden;
}
.id-card__qr svg { display: block; width: 100% !important; height: 100% !important; }
.id-card__qr-fallback { font-size: 4.6pt; font-weight: 500; color: var(--print-primary); text-align: center; }
.id-card__bottom-right { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; padding-bottom: 0.3mm; }
.id-card__signature { min-height: 4.6mm; display: flex; align-items: flex-end; justify-content: center; }
.id-card__signature img { height: 4.6mm; max-width: 24mm; object-fit: contain; display: block; }
.id-card__signature-line { width: 100%; height: 0.15mm; background: var(--print-primary); margin: 0 0.4mm 0.7mm; }
.id-card__signature-label { text-align: center; font-size: 4.8pt; font-weight: 500; color: var(--print-ink); letter-spacing: 0.02mm; text-transform: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.id-card__footer-accent {
  height: 1mm; flex: none;
  background: linear-gradient(90deg, var(--print-accent), var(--print-primary) 55%, var(--print-deep));
  clip-path: polygon(0 35%, 35% 100%, 72% 35%, 100% 0, 100% 100%, 0 100%);
}
${SCHOOL_BRANCH_CHIP_CSS}
`;

const SHEET_CSS = `
.a4-id-sheet {
  position: relative;
  width: 297mm; height: 210mm; padding: 8mm; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center;
  background: #fff; border: 1px solid #eef2f7; border-radius: 3mm;
  box-shadow: 0 12px 28px -14px rgba(11,31,51,.4);
  break-after: page; page-break-after: always;
}
.a4-id-sheet:last-child { break-after: auto; page-break-after: auto; }
.a4-id-sheet__grid {
  flex: 0 0 auto;
  display: grid; grid-template-columns: repeat(5, 53mm); grid-template-rows: repeat(2, 84mm);
  gap: 4mm; width: 281mm; height: 172mm;
}
.a4-id-sheet__brand {
  position: absolute; left: 50%; bottom: 3mm; transform: translateX(-50%);
}
`;

const PREVIEW_CSS = `
.id-card-sheet-scroll {
  width: 100%; overflow: auto; display: flex; flex-direction: column;
  align-items: center; gap: 24px; padding: 8px 0 16px;
}
.id-card-sheet-holder { flex: 0 0 auto; overflow: hidden; }
.id-card-sheet-content { transform-origin: top left; }
`;

const PRINT_CSS = `
${printFontFaceCss()}
@page { size: A4 landscape; margin: 0; }
html, body {
  margin: 0; padding: 0; background: #fff;
  font-family: ${PRINT_FONT_STACK}; ${PRINT_FONT_SMOOTHING}
}
.a4-id-sheet { border: none; border-radius: 0; box-shadow: none; }
@media print {
  html, body, .a4-id-sheet, .id-card, .id-card * {
    -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
    -webkit-font-smoothing: antialiased !important; text-rendering: optimizeLegibility !important;
  }
}
`;

function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function calculateAge(dateOfBirth: string | null | undefined): number | null {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

interface SecurityContext {
  schoolName: string;
  academicYear: string;
  affiliatedBoard: string | null;
  registrationNumber: string | null;
  udiseCode: string | null;
  addressLine: string | null;
}

function buildSecurityCode(student: StudentListItem, context: SecurityContext): string {
  const parts = [
    student.id,
    student.fullName,
    student.rollNumber ?? '',
    student.className ?? '',
    String(student.dateOfBirth ?? ''),
    student.guardianName ?? '',
    student.guardianMobile ?? '',
    student.address ?? '',
    context.schoolName,
    context.academicYear,
    context.affiliatedBoard ?? '',
    context.registrationNumber ?? '',
    context.udiseCode ?? '',
    context.addressLine ?? '',
  ];
  let hash = 0x811c9dc5;
  const source = parts.join('\u001f');
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(-7);
}

interface CardOptions {
  schoolName: string;
  branchName: string | null;
  motto: string | null;
  logoUrl: string | null;
  affiliatedBoard: string | null;
  trustName: string | null;
  registrationNumber: string | null;
  udiseCode: string | null;
  addressLine: string | null;
  phone: string | null;
  academicYearName: string;
  securityCode: string;
  qrSvg: string;
  signatureDataUrl: string | null;
  signatory: string;
}

function buildCardMarkup(student: StudentListItem, options: CardOptions): string {
  const markText = schoolInitials(options.schoolName);
  const branchName = normalizeBranchName(options.branchName);

  const mark = options.logoUrl
    ? `<img src="${escapeHtml(options.logoUrl)}" alt="" />`
    : `<span style="font-size:${(9 * monogramFontScale(markText)).toFixed(1)}pt">${escapeHtml(markText)}</span>`;

  const photo = student.photoUrl
    ? `<img src="${escapeHtml(student.photoUrl)}" alt="" />`
    : escapeHtml(studentInitials(student.fullName));

  const gender = student.gender
    ? student.gender.charAt(0) + student.gender.slice(1).toLowerCase()
    : '—';
  const dob = formatDate(student.dateOfBirth);
  const age = calculateAge(student.dateOfBirth);
  const ageText = age !== null ? `${age} yrs` : '';
  const guardian = student.guardianName ?? '—';
  const studentAddress = student.address ?? '—';
  const mobile = student.guardianMobile ?? '—';
  const roll = student.rollNumber ?? '—';
  const className = student.className ?? '—';
  const schoolContact = options.addressLine?.trim() || '-';
  const qr = options.qrSvg || '<div class="id-card__qr-fallback">QR</div>';
  const watermark = escapeHtml(`MARKS MINT · ${options.securityCode}`);

  const meta = (label: string, value: string | null | undefined) => {
    const display = value && String(value).trim() ? String(value) : '—';
    return `<div class="id-card__meta"><b>${escapeHtml(label)}</b><span title="${escapeHtml(display)}">${escapeHtml(display)}</span></div>`;
  };
  const optionalMeta = (label: string, value: string | null | undefined) => {
    const clean = value?.trim();
    return clean ? meta(label, clean) : '';
  };

  const schoolHeader = branchName
    ? `
    <div class="id-card__school id-card__school--split">
      <div class="id-card__school-identity">
        <div class="id-card__mark">${mark}</div>
        <div class="id-card__school-identity-copy">
          <div class="id-card__school-name" title="${escapeHtml(options.schoolName)}">${escapeHtml(options.schoolName)}</div>
          <div class="id-card__branch-divider">
            <span class="id-card__branch-line id-card__branch-line--left"></span>
            ${schoolBranchChipHtml(branchName)}
            <span class="id-card__branch-line id-card__branch-line--right"></span>
          </div>
        </div>
      </div>
      <div class="id-card__school-separator"></div>
      <div class="id-card__school-board">
        <div class="id-card__school-grid">
          ${meta('BOARD', options.affiliatedBoard)}
          ${optionalMeta('UDISE', options.udiseCode)}
          ${meta('REG. NO.', options.registrationNumber)}
          ${meta('RUN BY', options.trustName)}
        </div>
        <div class="id-card__school-address" title="${escapeHtml(schoolContact)}"><span class="id-card__school-address-icon">${printIcon('mapPin')}</span>${escapeHtml(schoolContact)}</div>
      </div>
    </div>`
    : `
    <div class="id-card__school">
      <div class="id-card__mark">${mark}</div>
      <div class="id-card__school-info">
        <div class="id-card__school-name" title="${escapeHtml(options.schoolName)}">${escapeHtml(options.schoolName)}</div>
        <div class="id-card__school-rule"></div>
        <div class="id-card__school-grid">
          ${meta('BOARD', options.affiliatedBoard)}
          ${optionalMeta('UDISE', options.udiseCode)}
          ${meta('REG. NO.', options.registrationNumber)}
          ${meta('RUN BY', options.trustName)}
        </div>
        <div class="id-card__school-address" title="${escapeHtml(schoolContact)}"><span class="id-card__school-address-icon">${printIcon('mapPin')}</span>${escapeHtml(schoolContact)}</div>
      </div>
    </div>`;

  const signatureBlock = options.signatureDataUrl
    ? `<div class="id-card__signature"><img src="${escapeHtml(options.signatureDataUrl)}" alt="" /></div><div class="id-card__signature-label">${escapeHtml(options.signatory)}</div>`
    : `<div class="id-card__signature-line"></div><div class="id-card__signature-label">${escapeHtml(options.signatory)}</div>`;

  return `
  <div class="id-card" data-watermark="${watermark}" contenteditable="false" spellcheck="false">
    <div class="id-card__top">Student Identity Card</div>

    ${schoolHeader}

    <div class="id-card__profile">
      <div class="id-card__photo"><div class="id-card__photo-inner">${photo}</div></div>
      <div class="id-card__identity">
        <div class="id-card__name" title="${escapeHtml(student.fullName)}">${escapeHtml(student.fullName)}</div>
        <div class="id-card__name-line"></div>
        <div class="id-card__roll-class">
          <div class="id-card__class-pill"><div class="id-card__field-label">Roll No.</div><div class="id-card__field-value" style="font-size:7.9pt;color:var(--print-primary);">${escapeHtml(roll)}</div></div>
          <div class="id-card__class-pill"><div class="id-card__field-label">Class</div><div class="id-card__field-value" title="${escapeHtml(className)}">${escapeHtml(className)}</div></div>
        </div>
        <div class="id-card__year" title="Academic year: ${escapeHtml(options.academicYearName)}"><span class="id-card__year-icon">${printIcon('calendarRange')}</span>Academic year: ${escapeHtml(options.academicYearName)}</div>
      </div>
    </div>

    <div class="id-card__info-grid">
      <div class="id-card__info-chip">
        <div class="id-card__info-icon">${printIcon('user')}</div>
        <div class="id-card__info-content">
          <div class="id-card__info-label">Gender</div>
          <div class="id-card__info-value">${escapeHtml(gender)}</div>
        </div>
      </div>
      <div class="id-card__info-chip id-card__info-chip--dob">
        <div class="id-card__info-icon">${printIcon('calendarDays')}</div>
        <div class="id-card__info-content">
          <div class="id-card__info-label">Date of Birth</div>
          <div class="id-card__info-dob">
            <span class="id-card__info-value" title="${escapeHtml(dob)}">${escapeHtml(dob)}</span>
            ${ageText ? `<span class="id-card__info-age">${escapeHtml(ageText)}</span>` : ''}
          </div>
        </div>
      </div>
    </div>

    <div class="id-card__info-chip id-card__info-chip--full">
      <div class="id-card__info-icon">${printIcon('users')}</div>
      <div class="id-card__info-content">
        <div class="id-card__info-label">Guardian</div>
        <div class="id-card__info-value" title="${escapeHtml(guardian)}">${escapeHtml(guardian)}</div>
      </div>
    </div>

    <div class="id-card__info-chip id-card__info-chip--full id-card__info-chip--multiline">
      <div class="id-card__info-icon">${printIcon('mapPin')}</div>
      <div class="id-card__info-content">
        <div class="id-card__info-label">Address</div>
        <div class="id-card__info-value" title="${escapeHtml(studentAddress)}">${escapeHtml(studentAddress)}</div>
      </div>
    </div>

    <div class="id-card__mobile">
      <div class="id-card__mobile-icon">${printIcon('phone')}</div>
      <div class="id-card__mobile-label">MOBILE NO.</div>
      <div class="id-card__mobile-number">${escapeHtml(mobile)}</div>
    </div>

    <div class="id-card__bottom">
      <div class="id-card__qr">${qr}</div>
      <div class="id-card__bottom-right">
        ${signatureBlock}
      </div>
    </div>

    ${options.phone ? `
    <div class="id-card__school-contact">
      <div class="id-card__school-contact-icon">${printIcon('phone')}</div>
      <div class="id-card__school-contact-copy">
        <span class="id-card__school-contact-label">School contact:</span>
        <span class="id-card__school-contact-number" title="${escapeHtml(options.phone)}">${escapeHtml(options.phone)}</span>
      </div>
    </div>` : ''}

    <div class="id-card__footer-accent"></div>
  </div>`;
}

function buildQrPayload(student: StudentListItem, securityCode: string): string {
  return `MM-${student.id.slice(0, 8).toUpperCase()}-${securityCode}`;
}

function buildSheetMarkup(
  pageStudents: readonly StudentListItem[],
  options: Omit<CardOptions, 'qrSvg' | 'securityCode'>,
  qrSvgs: Record<string, string>,
  securityCodes: Record<string, string>,
): string {
  return `
  <div class="a4-id-sheet">
    <div class="a4-id-sheet__grid">
      ${pageStudents
        .map((student) =>
          buildCardMarkup(student, {
            ...options,
            qrSvg: qrSvgs[student.id] ?? '',
            securityCode: securityCodes[student.id] ?? '',
          }),
        )
        .join('')}
    </div>
    ${marksMintLockupHtml('a4-id-sheet__brand', { heightMm: 12 })}
  </div>`;
}

export function IdCardPrintModal({
  open,
  onClose,
  students,
  classes,
  selectedClass,
  academicYearName,
}: IdCardPrintModalProps) {
  const school = useAuthStore((state) => state.school);
  const user = useAuthStore((state) => state.user);
  const [qrSvgs, setQrSvgs] = useState<Record<string, string>>({});
  const [qrProgress, setQrProgress] = useState<number | null>(null);
  const [printBlocked, setPrintBlocked] = useState(false);
  const [sheetScale, setSheetScale] = useState(1);
  const sheetScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = sheetScrollRef.current;
    if (!open || !element) return;
    const updateScale = () => {
      const available = element.clientWidth - 32;
      setSheetScale(Math.min(1, Math.max(0.3, available / SHEET_WIDTH_PX)));
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);

  const profileQuery = useQuery({
    queryKey: ['school-profile'],
    queryFn: schoolApi.getProfile,
    enabled: open,
  });
  const profile = profileQuery.data;

  const schoolName = profile?.name ?? school?.name ?? 'School';
  const academicYear = academicYearName ?? '—';
  const sortedStudents = useMemo(
    () => sortIdCardStudents(students, classes),
    [students, classes],
  );
  const addressLine = useMemo(() => {
    const locality = profile?.addressLine1?.trim() || profile?.city?.trim() || '';
    const parts = [locality, profile?.block ?? '', profile?.district ?? '', profile?.state ?? '']
      .map((part) => part.trim())
      .filter(Boolean);

    const deduped = parts.filter(
      (part, index) => parts.findIndex((value) => value.toLowerCase() === part.toLowerCase()) === index,
    );

    return deduped.length > 0 ? deduped.join(', ') : null;
  }, [profile]);
  const securityContext = useMemo<SecurityContext>(
    () => ({
      schoolName,
      academicYear,
      affiliatedBoard: profile?.affiliatedBoard ?? null,
      registrationNumber: profile?.registrationNumber ?? null,
      udiseCode: profile?.udiseCode ?? school?.udiseCode ?? null,
      addressLine,
    }),
    [schoolName, academicYear, profile, school?.udiseCode, addressLine],
  );
  const securityCodes = useMemo(() => {
    const codes: Record<string, string> = {};
    sortedStudents.forEach((student) => {
      codes[student.id] = buildSecurityCode(student, securityContext);
    });
    return codes;
  }, [sortedStudents, securityContext]);

  const pages = useMemo(() => {
    const result: StudentListItem[][] = [];
    for (let index = 0; index < sortedStudents.length; index += CARDS_PER_PAGE) {
      result.push(sortedStudents.slice(index, index + CARDS_PER_PAGE));
    }
    return result;
  }, [sortedStudents]);

  useEffect(() => {
    if (!open || students.length === 0) return;
    let cancelled = false;
    setQrSvgs({});
    setQrProgress(0);

    void mapWithConcurrency(
      students,
      4,
      async (student) => {
        try {
          const qr = new QRCodeStyling({
            width: 128,
            height: 128,
            type: 'svg',
            data: buildQrPayload(student, securityCodes[student.id] ?? ''),
            margin: 1,
            qrOptions: { errorCorrectionLevel: 'M' },
            dotsOptions: { type: 'square', color: THEME.deep },
            cornersSquareOptions: { type: 'square', color: THEME.deep },
            cornersDotOptions: { type: 'square', color: THEME.qrCorner },
            backgroundOptions: { color: '#FFFFFF' },
          });
          const raw = await qr.getRawData('svg');
          if (!(raw instanceof Blob)) return null;
          const svg = await raw.text();
          return [student.id, svg] as const;
        } catch {
          return null;
        }
      },
      (completed) => {
        if (!cancelled) setQrProgress(Math.round((completed / students.length) * 100));
      },
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      entries.forEach((entry) => {
        if (entry) next[entry[0]] = entry[1];
      });
      setQrSvgs(next);
      setQrProgress(null);
    });

    return () => {
      cancelled = true;
    };
  }, [open, students, securityCodes]);

  const cardOptions = useMemo<Omit<CardOptions, 'qrSvg' | 'securityCode'>>(() => {
    return {
      schoolName,
      branchName: profile?.branchName ?? school?.branchName ?? null,
      motto: profile?.motto ?? school?.motto ?? null,
      logoUrl: profile?.logoUrl ?? school?.logoUrl ?? null,
      affiliatedBoard: profile?.affiliatedBoard ?? null,
      trustName: profile?.trustName ?? null,
      registrationNumber: profile?.registrationNumber ?? null,
      udiseCode: profile?.udiseCode ?? school?.udiseCode ?? null,
      addressLine,
      phone: profile?.phone ?? null,
      academicYearName: academicYear,
      signatureDataUrl: user?.signatureDataUrl ?? null,
      signatory: user?.designation?.trim() || "Principal's Signature",
    };
  }, [
    profile,
    school?.logoUrl,
    school?.motto,
    school?.udiseCode,
    user?.designation,
    user?.signatureDataUrl,
    schoolName,
    academicYear,
    addressLine,
  ]);

  const handlePrint = () => {
    setPrintBlocked(false);
    const pageHtml = pages
      .map((pageStudents) =>
        buildSheetMarkup(pageStudents, cardOptions, qrSvgs, securityCodes),
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ID Cards - ${escapeHtml(selectedClass)}</title>
  <style>${SHEET_CSS}${ID_CARD_CSS}${PRINT_CSS}</style>
</head>
<body>
  ${pageHtml}
  <script>window.onload = () => { window.focus(); window.print(); };</script>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setPrintBlocked(true);
      return;
    }
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <>
      <TaskProgressLoader
        open={open && qrProgress !== null}
        percent={qrProgress ?? 0}
        title="Preparing ID cards"
        label="Generating verification QR codes…"
        detail={`${students.length} card QR codes for ${selectedClass}.`}
        message="Keep this window open while every card's QR code is generated."
      />
      <Modal
      open={open}
      onClose={onClose}
      title="Print ID cards"
      description={`${sortedStudents.length} card${sortedStudents.length === 1 ? '' : 's'} · ${pages.length} A4 landscape page${pages.length === 1 ? '' : 's'} · ${selectedClass}`}
      icon={<IdCard className="h-5 w-5" />}
      size="full"
      footer={
        <>
          {printBlocked && (
            <span className="self-center text-[11px] font-semibold text-amber-700">
              Allow pop-ups to open the print preview.
            </span>
          )}
          <Button onClick={handlePrint} disabled={sortedStudents.length === 0 || qrProgress !== null}>
            <Printer className="h-4 w-4" /> Print cards
          </Button>
        </>
      }
    >
      <style>{ID_CARD_CSS}</style>
      <style>{SHEET_CSS}</style>
      <style>{PREVIEW_CSS}</style>
      <div className="id-card-sheet-scroll" ref={sheetScrollRef}>
        {pages.map((pageStudents, pageIndex) => (
          <div
            key={pageIndex}
            className="id-card-sheet-holder"
            style={{
              width: SHEET_WIDTH_PX * sheetScale,
              height: SHEET_HEIGHT_PX * sheetScale,
            }}
          >
            <div
              className="id-card-sheet-content"
              style={{ transform: `scale(${sheetScale})` }}
              dangerouslySetInnerHTML={{
                __html: buildSheetMarkup(pageStudents, cardOptions, qrSvgs, securityCodes),
              }}
            />
          </div>
        ))}
      </div>
      </Modal>
    </>
  );
}
