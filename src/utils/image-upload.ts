export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 1024 * 1024;
export const MAX_DATA_URL_CHARS = 1_500_000;

/** Student photos are capped at 200 KB each so 50 fit in one bulk request. */
export const MAX_STUDENT_PHOTO_BYTES = 200 * 1024;
export const MAX_BULK_PHOTOS_PER_UPLOAD = 50;
/** Base64 adds ~4 chars per 3 bytes; the extra characters cover the data URL prefix. */
export const MAX_STUDENT_PHOTO_DATA_URL_CHARS = Math.ceil((MAX_STUDENT_PHOTO_BYTES / 3) * 4) + 128;

export interface ImageUploadLimit {
  maxBytes: number;
  maxDataUrlChars: number;
}

export const STANDARD_IMAGE_LIMIT: ImageUploadLimit = {
  maxBytes: MAX_IMAGE_BYTES,
  maxDataUrlChars: MAX_DATA_URL_CHARS,
};

/** Profile photos, signatures and school logos are compressed to keep uploads small. */
export const PROFILE_IMAGE_LIMIT: ImageUploadLimit = {
  maxBytes: 512 * 1024,
  maxDataUrlChars: Math.ceil(((512 * 1024) / 3) * 4) + 128,
};

export const STUDENT_PHOTO_LIMIT: ImageUploadLimit = {
  maxBytes: MAX_STUDENT_PHOTO_BYTES,
  maxDataUrlChars: MAX_STUDENT_PHOTO_DATA_URL_CHARS,
};

const MAX_DIMENSION = 1600;

function isAllowed(type: string): boolean {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('The image could not be read.'));
    };
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(file);
  });
}

async function loadImage(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file, { imageOrientation: 'from-image' });
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('The image could not be read.'));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Returns a data URL within the given size limit (1 MB by default, 200 KB for
 * student photos).
 *
 * Images already under the limit are returned byte-for-byte with no
 * re-encoding, so there is no quality loss at all. Larger images are scaled
 * down and encoded at the highest quality that still fits the limit.
 */
export async function processImageForUpload(
  file: File,
  limit: ImageUploadLimit = STANDARD_IMAGE_LIMIT,
): Promise<string> {
  if (!isAllowed(file.type)) {
    throw new Error('Choose a PNG, JPEG or WebP image.');
  }

  if (file.size <= limit.maxBytes) {
    const original = await readFileAsDataUrl(file);
    if (original.length <= limit.maxDataUrlChars) return original;
  }

  const source = await loadImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot process images.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);

  const mimeTypes =
    file.type === 'image/png'
      ? ['image/webp', 'image/jpeg']
      : [file.type, 'image/webp', 'image/jpeg'];
  const qualities = [0.95, 0.9, 0.85, 0.8, 0.72, 0.65, 0.55];

  for (const type of mimeTypes) {
    for (const quality of qualities) {
      const dataUrl = canvas.toDataURL(type, quality);
      if (dataUrl.length <= limit.maxDataUrlChars) return dataUrl;
    }
  }

  throw new Error('This image is too large to fit after compression. Choose a smaller image.');
}
