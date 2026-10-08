import { useState } from 'react';

/** An upload with its progress (0–100, null when idle). */
export function useUploadProgress() {
  const [progress, setProgress] = useState<number | null>(null);
  return { progress, setProgress, reset: () => setProgress(null) };
}
