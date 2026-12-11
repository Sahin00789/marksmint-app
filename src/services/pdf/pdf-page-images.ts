/** Renders real generated PDF pages to PNG data URLs for in-app previews. */

import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { yieldToUi } from './pdf-progress.js';

type PdfjsLib = typeof import('pdfjs-dist');

let pdfjsPromise: Promise<PdfjsLib> | undefined;

async function loadPdfjs(): Promise<PdfjsLib> {
  pdfjsPromise ??= import('pdfjs-dist').then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = workerSrc;
    return lib;
  });
  return pdfjsPromise;
}

/** One PNG data URL per page, in document order, with no PDF viewer/iframe. */
export async function pdfBlobToPageDataUrls(
  blob: Blob,
  scale = 1.5,
  onProgress?: (percent: number) => void,
): Promise<string[]> {
  const data = new Uint8Array(await blob.arrayBuffer());
  const pdfjsLib = await loadPdfjs();
  const pdfDocument = await pdfjsLib.getDocument({ data }).promise;
  const pages: string[] = [];
  onProgress?.(0);

  try {
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      // Give the browser a frame between pages so the percentage loader can
      // repaint instead of freezing until every page has been encoded.
      await yieldToUi();
      const page = await pdfDocument.getPage(pageNumber);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create a canvas for the PDF page preview.');
      try {
        await page.render({ canvasContext: context, viewport }).promise;
        pages.push(canvas.toDataURL('image/png'));
      } finally {
        page.cleanup();
        canvas.width = 0;
        canvas.height = 0;
      }
      onProgress?.(Math.round((pageNumber / pdfDocument.numPages) * 100));
    }
  } finally {
    await pdfDocument.destroy();
  }

  return pages;
}
