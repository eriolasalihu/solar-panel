import { useCallback, useEffect, useRef, useState } from 'react';
import { VOICE_MAX_SECONDS } from '@/config';

const isSupported = () =>
  typeof window !== 'undefined' &&
  typeof window.MediaRecorder !== 'undefined' &&
  'mediaDevices' in navigator;

/**
 * The formats the server takes, best first, with the file's extension:
 * Chrome and Firefox record WebM or Ogg, Safari on iPhone records MP4.
 */
const VOICE_FORMATS = [
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/webm', ext: 'webm' },
  { mime: 'audio/mp4', ext: 'm4a' },
  { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
] as const;

const pickFormat = () =>
  VOICE_FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime));

/**
 * The recording as a file to upload, typed without codec parameters
 * ("audio/webm"), as the server checks the plain type.
 */
const toFile = (chunks: Blob[], recordedMime: string) => {
  const type = (recordedMime || 'audio/mp4').split(';')[0] ?? 'audio/mp4';
  const ext =
    VOICE_FORMATS.find((f) => f.mime.startsWith(type))?.ext ??
    type.split('/')[1] ??
    'audio';
  return new File(chunks, `mesazh-zanor.${ext}`, { type });
};

/**
 * One voice message: record, stop, play back, discard. Uses the
 * browser's MediaRecorder (Safari on iPhone has it from iOS 14.3);
 * `supported` is false where it doesn't, so the screen can point to the
 * keyboard's microphone instead. The format is one the server takes
 * (WebM, or MP4 on iPhone). The recording's URL is released when it is
 * discarded, replaced or the screen closes.
 */
export function useVoiceRecorder() {
  const [supported] = useState(isSupported);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);
  const urlRef = useRef<string | null>(null);

  const stopTimer = () => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
  };

  const keepRecording = (next: File | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = next ? URL.createObjectURL(next) : null;
    setUrl(urlRef.current);
    setFile(next);
  };

  const stop = useCallback(() => {
    stopTimer();
    if (recorder.current?.state === 'recording') recorder.current.stop();
    setRecording(false);
  }, []);

  useEffect(
    () => () => {
      stopTimer();
      const active = recorder.current;
      if (active) {
        // Leaving mid-recording: drop it rather than make a URL nobody frees.
        active.onstop = null;
        if (active.state === 'recording') active.stop();
        active.stream.getTracks().forEach((track) => track.stop());
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  // A message stops by itself at the limit.
  useEffect(() => {
    if (recording && seconds >= VOICE_MAX_SECONDS) stop();
  }, [recording, seconds, stop]);

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      const chunks: Blob[] = [];
      const format = pickFormat();
      const next = new MediaRecorder(
        stream,
        format ? { mimeType: format.mime } : undefined,
      );
      next.ondataavailable = (event) => chunks.push(event.data);
      next.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        keepRecording(toFile(chunks, next.mimeType || format?.mime || ''));
      };
      recorder.current = next;
      next.start();
      keepRecording(null);
      setSeconds(0);
      setRecording(true);
      timer.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError(
        'Mikrofoni nuk u hap. Lejoje te cilësimet e shfletuesit, ose përdor mikrofonin e tastierës te «Shënim».',
      );
    }
  };

  const discard = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setUrl(null);
    setFile(null);
    setSeconds(0);
  }, []);

  return {
    supported,
    recording,
    seconds,
    /** The recording, to play back here. */
    url,
    /** The recording, to upload. */
    file,
    error,
    start,
    stop,
    discard,
  };
}
