/**
 * Shared progress plumbing for PDF / QR generation.
 *
 * Generation has two very different phases: building image assets (many small
 * async jobs) and laying out the PDF (one long, blocking call). Splitting the
 * 0–100 range between them keeps the percentage loader honest, and yielding to
 * the browser between phases means the loader can actually paint.
 */

export type PdfProgressCallback = (percent: number) => void;

/** Single-document PDFs spend the first 40% on the logo / photo / QR assets. */
export const SINGLE_DOC_ASSET_PERCENT = 40;
/** Bulk PDFs spend the first 65% on the per-student QR / image assets. */
export const BULK_ASSET_PERCENT = 65;

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Map a 0–100 child progress onto a 0–`max` slice of the overall task. */
export function scalePercent(value: number, max: number): number {
  return clampPercent((clampPercent(value) / 100) * max);
}

/** Give React a frame to paint the loader before a synchronous layout pass. */
export function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
      return;
    }
    setTimeout(resolve, 0);
  });
}

/**
 * Run async work with a bounded number of workers. Unbounded `Promise.all`
 * over a whole class floods the network and allocates every QR at once, which
 * is what makes bulk printing feel like the computer is hanging.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  onItemDone?: (completed: number) => void,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  const workerCount = Math.max(1, Math.min(limit, items.length));
  let cursor = 0;
  let completed = 0;

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < items.length) {
        const index = cursor;
        cursor += 1;
        results[index] = await worker(items[index]!, index);
        completed += 1;
        onItemDone?.(completed);
      }
    }),
  );

  return results;
}
