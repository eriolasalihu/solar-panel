import { useCallback, useRef } from 'react';

interface GeoFix {
  lat: number;
  lng: number;
}

/** A position is reused for 2 minutes (several photos in a row). */
const MAX_AGE_MS = 120_000;

/**
 * Where the phone is, for the photos of a field report. The browser asks
 * for permission the first time only; a refusal, a timeout or no GPS
 * gives null and the report goes on without a place (never blocks).
 */
export function useGeoFix() {
  const last = useRef<{ fix: GeoFix; at: number } | null>(null);
  const refused = useRef(false);

  return useCallback(async (): Promise<GeoFix | null> => {
    if (last.current && Date.now() - last.current.at < MAX_AGE_MS) {
      return last.current.fix;
    }
    if (refused.current || !('geolocation' in navigator)) return null;
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const fix = { lat: coords.latitude, lng: coords.longitude };
          last.current = { fix, at: Date.now() };
          resolve(fix);
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) refused.current = true;
          resolve(last.current?.fix ?? null);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: MAX_AGE_MS },
      );
    });
  }, []);
}
