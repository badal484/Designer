const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
/** Largest photo we accept from the device, before shrinking. */
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
/** Uploads above this are shrunk; the server accepts up to 4 MB. */
const SHRINK_ABOVE_BYTES = 1.5 * 1024 * 1024;
const MAX_EDGE = 1600;

export const PHOTO_ACCEPT = ACCEPTED.join(',');

export class PhotoError extends Error {}

/**
 * Checks a chosen photo and shrinks large ones in the browser (longest edge
 * 1600 px, JPEG). Phone photos are often 5-10 MB; this keeps uploads fast and
 * under hosting body limits, and strips location data along the way.
 */
export async function preparePhoto(file: File): Promise<File> {
  if (!ACCEPTED.includes(file.type)) throw new PhotoError('Choose a JPEG, PNG or WebP photo.');
  if (file.size > MAX_INPUT_BYTES) throw new PhotoError('That photo is over 20 MB. Choose a smaller one.');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PhotoError("That photo couldn't be opened. Try another one.");
  }
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= SHRINK_ABOVE_BYTES) return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return file;
    // JPEG has no transparency: paint white behind PNG cut-outs.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}
