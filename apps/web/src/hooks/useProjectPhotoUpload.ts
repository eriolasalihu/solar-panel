import { useCallback, useEffect, useRef, useState } from 'react';
import { PHOTO_MAX_SIDE, REPORT_MAX_PHOTOS } from '@/config';
import { resizeImage } from '@/utils';

/** A photo picked for a report: the resized file and its preview. */
export interface PhotoDraft {
  id: number;
  file: File;
  previewUrl: string;
}

/**
 * The photos of a field report before they are sent. Each picked photo is
 * shrunk right away (max 2000 px, JPEG) so the upload is quick on mobile
 * data; a photo the browser can't decode is kept as it is. At most
 * `max` photos; the rest are skipped and counted in `skipped`.
 */
export function useProjectPhotoUpload(max = REPORT_MAX_PHOTOS) {
  const [photos, setPhotos] = useState<PhotoDraft[]>([]);
  const [preparing, setPreparing] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const nextId = useRef(0);
  // Every preview URL still alive, released on remove, clear and unmount.
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const alive = urls.current;
    return () => alive.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const release = (drafts: PhotoDraft[]) =>
    drafts.forEach(({ previewUrl }) => {
      URL.revokeObjectURL(previewUrl);
      urls.current.delete(previewUrl);
    });

  const add = async (files: File[]) => {
    const room = Math.max(0, max - photos.length - preparing);
    const picked = files.slice(0, room);
    setSkipped(files.length - picked.length);
    if (picked.length === 0) return;

    setPreparing((n) => n + picked.length);
    const resized = await Promise.all(
      picked.map((file) => resizeImage(file, PHOTO_MAX_SIDE)),
    );
    setPreparing((n) => n - picked.length);
    const drafts = resized.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      urls.current.add(previewUrl);
      nextId.current += 1;
      return { id: nextId.current, file, previewUrl };
    });
    setPhotos((prev) => [...prev, ...drafts]);
  };

  const remove = (id: number) => {
    release(photos.filter((p) => p.id === id));
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  // Stable, so a form can call it from an effect when it closes.
  const clear = useCallback(() => {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current.clear();
    setPhotos([]);
    setSkipped(0);
  }, []);

  return {
    photos,
    files: photos.map((p) => p.file),
    /** Photos still being shrunk. */
    preparing: preparing > 0,
    /** No room for more. */
    full: photos.length + preparing >= max,
    skipped,
    add,
    remove,
    clear,
  };
}
