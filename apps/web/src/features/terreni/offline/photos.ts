import { resizeImage } from '@/utils';

// A photo before it is queued: the moment it was taken, read from the
// EXIF header first (SPEC C-5: compression strips EXIF), then the file
// shrunk to at most 1600 px on its longer side as JPEG 0.8, so it uploads
// in seconds on mobile data. GPS is never read.

export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_QUALITY = 0.8;
/** The server refuses bigger files (10 MB). */
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

export interface PreparedPhoto {
  clientPhotoId: string;
  file: File;
  takenAt: string | null;
  previewUrl: string;
}

const EXIF_HEADER = 'Exif\0\0';
const TAG_EXIF_IFD = 0x8769;
const TAG_DATETIME_ORIGINAL = 0x9003;
const TAG_DATETIME = 0x0132;

const readAscii = (view: DataView, offset: number, length: number) => {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
};

/** "2026:11:09 14:12:00" (camera local time) -> "2026-11-09T14:12:00" */
const exifDateToIso = (value: string) => {
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const [, y, m, d, hh, mm, ss] = match;
  if (y === '0000') return null;
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}`;
};

/** Finds a tag's ASCII value in an IFD; null when absent. */
const findAscii = (
  view: DataView,
  tiff: number,
  ifd: number,
  little: boolean,
  tag: number,
): string | null => {
  if (ifd + 2 > view.byteLength) return null;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i += 1) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > view.byteLength) return null;
    if (view.getUint16(entry, little) !== tag) continue;
    const type = view.getUint16(entry + 2, little);
    const length = view.getUint32(entry + 4, little);
    if (type !== 2) return null;
    // Values longer than 4 bytes live at an offset from the TIFF header.
    const at =
      length > 4 ? tiff + view.getUint32(entry + 8, little) : entry + 8;
    if (at + length > view.byteLength) return null;
    return readAscii(view, at, length);
  }
  return null;
};

const findPointer = (
  view: DataView,
  ifd: number,
  little: boolean,
  tag: number,
): number | null => {
  if (ifd + 2 > view.byteLength) return null;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i += 1) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > view.byteLength) return null;
    if (view.getUint16(entry, little) === tag) {
      return view.getUint32(entry + 8, little);
    }
  }
  return null;
};

/**
 * The EXIF DateTimeOriginal of a JPEG as an ISO local time, or null when
 * the file has none (a screenshot, a PNG, a HEIC). Reads only the first
 * 128 kB.
 */
export async function readExifTakenAt(file: File): Promise<string | null> {
  if (file.type !== 'image/jpeg') return null;
  try {
    const head = await file.slice(0, 128 * 1024).arrayBuffer();
    const view = new DataView(head);
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset);
      const size = view.getUint16(offset + 2);
      if (marker === 0xffe1) {
        const start = offset + 4;
        if (readAscii(view, start, 6) !== EXIF_HEADER.slice(0, 4)) return null;
        const tiff = start + 6;
        if (tiff + 8 > view.byteLength) return null;
        const little = view.getUint16(tiff) === 0x4949;
        const ifd0 = tiff + view.getUint32(tiff + 4, little);
        const exifIfd = findPointer(view, ifd0, little, TAG_EXIF_IFD);
        const original =
          exifIfd === null
            ? null
            : findAscii(
                view,
                tiff,
                tiff + exifIfd,
                little,
                TAG_DATETIME_ORIGINAL,
              );
        const value =
          original ?? findAscii(view, tiff, ifd0, little, TAG_DATETIME);
        return value ? exifDateToIso(value) : null;
      }
      // Image data starts: no EXIF before it.
      if (marker === 0xffda) return null;
      offset += 2 + size;
    }
    return null;
  } catch {
    return null;
  }
}

let nextPhotoNr = 0;

/**
 * Reads when the photo was taken, then shrinks it. The preview URL is
 * the caller's to revoke.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const takenAt =
    (await readExifTakenAt(file)) ??
    (file.lastModified ? new Date(file.lastModified).toISOString() : null);
  const shrunk = await resizeImage(file, PHOTO_MAX_SIDE, PHOTO_QUALITY);
  nextPhotoNr += 1;
  return {
    clientPhotoId: `p${Date.now().toString(36)}${nextPhotoNr}`,
    file: shrunk,
    takenAt,
    previewUrl: URL.createObjectURL(shrunk),
  };
}
