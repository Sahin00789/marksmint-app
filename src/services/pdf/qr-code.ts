/** Lightweight QR generator shared by document previews and printable PDFs. */

import QRCodeStyling from 'qr-code-styling';

/** The QR is drawn at ~52pt in the PDF; 220px stays crisp without a 360px canvas per student. */
const QR_RENDER_SIZE = 220;
const QR_MARGIN = 0;
const MAX_CACHE_ENTRIES = 80;

/** One result per payload/palette, reused by preview, print and download. */
const qrCache = new Map<string, Promise<string | undefined>>();

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read QR image data'));
    reader.readAsDataURL(blob);
  });
}

async function generateQrDataUrl(
  payload: string,
  color: string,
  cornerColor: string,
): Promise<string | undefined> {
  try {
    const qr = new QRCodeStyling({
      width: QR_RENDER_SIZE,
      height: QR_RENDER_SIZE,
      type: 'canvas',
      data: payload,
      margin: QR_MARGIN,
      qrOptions: { errorCorrectionLevel: 'M' },
      dotsOptions: {
        type: 'rounded',
        gradient: {
          type: 'linear',
          rotation: 45,
          colorStops: [
            { offset: 0, color },
            { offset: 1, color: cornerColor },
          ],
        },
      },
      cornersSquareOptions: { type: 'extra-rounded', color: cornerColor },
      cornersDotOptions: { type: 'dot', color },
      backgroundOptions: { color: '#FFFFFF' },
    });
    const raw = await qr.getRawData('png');
    if (typeof raw === 'string') return raw;
    if (raw instanceof Blob) return await blobToDataUrl(raw);
    return undefined;
  } catch {
    return undefined;
  }
}

/** Generates a real, scannable QR as a PNG data URL (never a decorative matrix). */
export function createQrDataUrl(
  payload: string,
  color: string,
  cornerColor: string,
): Promise<string | undefined> {
  const key = `${QR_RENDER_SIZE}|${QR_MARGIN}|${color}|${cornerColor}|${payload}`;
  let task = qrCache.get(key);
  if (task) return task;

  task = generateQrDataUrl(payload, color, cornerColor);
  qrCache.set(key, task);
  if (qrCache.size > MAX_CACHE_ENTRIES) {
    const oldest = qrCache.keys().next().value;
    if (oldest !== undefined) qrCache.delete(oldest);
  }
  return task;
}
