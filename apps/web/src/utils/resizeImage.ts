/** Decodes an image file into something a canvas can draw. */
async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file);
  } catch {
    // Older Safari can't make a bitmap from every format, but an <img>
    // decodes whatever the browser can show (HEIC included on iPhone).
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

const sizeOf = (image: ImageBitmap | HTMLImageElement) =>
  image instanceof HTMLImageElement
    ? { width: image.naturalWidth, height: image.naturalHeight }
    : { width: image.width, height: image.height };

/**
 * Shrinks a photo to at most `maxSide` pixels on its longer side and saves
 * it as JPEG, so a 12 MP iPhone photo uploads in seconds on mobile data.
 * Anything that can't be decoded (or isn't an image) is returned as is;
 * the server accepts HEIC too.
 */
export async function resizeImage(
  file: File,
  maxSide: number,
  quality = 0.85,
): Promise<File> {
  try {
    const image = await decode(file);
    const { width, height } = sizeOf(image);
    const scale = Math.min(1, maxSide / Math.max(width, height));
    // Already small and already JPEG: nothing to gain.
    if (scale === 1 && file.type === 'image/jpeg') return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (image instanceof ImageBitmap) image.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!blob) return file;
    const name = `${file.name.replace(/\.[^.]+$/, '') || 'foto'}.jpg`;
    return new File([blob], name, {
      type: 'image/jpeg',
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}
