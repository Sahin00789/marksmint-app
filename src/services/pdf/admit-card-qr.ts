/** Per-student admit-card QR payload, shared by preview and printable PDF. */

import type { AdmitCardBundle, AdmitCardStudent } from '../../types/domain.js';

export interface AdmitCardQrInput {
  bundle: AdmitCardBundle;
  student: AdmitCardStudent;
}

/** One payload per candidate, identical to the QR embedded in the PDF. */
export function admitCardQrPayload({ bundle, student }: AdmitCardQrInput): string {
  return JSON.stringify({
    school: bundle.school.name,
    session: bundle.academicYear.name,
    exam: bundle.examination.name,
    class: bundle.class.className,
    roll: student.rollNumber,
    student: student.fullName,
    issuedOn: bundle.generatedAt.slice(0, 10),
  });
}
