import { fileTypeFromBuffer } from 'file-type';
import multer from 'multer';
import { badRequest } from '../lib/http-error.js';

// Vercel functions accept request bodies up to 4.5 MB; the web app resizes
// photos before upload, so real uploads are far smaller than this.
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const ALLOWED = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

/** Accepts one file per request, held in memory until it has been checked. */
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 10, fieldSize: 64 * 1024 },
});

export interface CheckedImage {
  buffer: Buffer;
  mimeType: string;
  extension: string;
}

/**
 * Decides the file type from its content, not from the name or the
 * browser-reported type, which anyone can fake.
 */
export async function checkImage(file: Express.Multer.File | undefined): Promise<CheckedImage> {
  if (!file) throw badRequest('Add a photo.');
  const detected = await fileTypeFromBuffer(file.buffer);
  const extension = detected && ALLOWED.get(detected.mime);
  if (!detected || !extension) throw badRequest('Photos must be JPEG, PNG or WebP images.');
  return { buffer: file.buffer, mimeType: detected.mime, extension };
}
