import { useEffect, useRef, useState } from 'react';
import { ENGINEER_TEXT } from '@/config';
import type { IDownloadedFile } from '@/interfaces';

/** The offer PDF kept on the phone: a link to open or save it again. */
type OfferFile = { url: string; fileName: string };

/**
 * A new tab opened right on the tap, before the PDF is fetched: iPhone
 * Safari blocks a tab opened later, after the request. It says the offer
 * is coming until the PDF replaces it. Null when the browser refused.
 */
const openPendingTab = () => {
  const tab = window.open('', '_blank');
  if (tab) {
    try {
      tab.document.title = ENGINEER_TEXT.offerPreparing;
      tab.document.body.textContent = ENGINEER_TEXT.offerPreparing;
    } catch {
      // Only the words are lost; the PDF still loads.
    }
  }
  return tab;
};

/**
 * Opening an offer PDF fetched with the login: `begin()` on the tap opens
 * the tab, `done(pdf)` shows the PDF in it (or, when the browser blocked
 * the tab, says so), `fail()` closes it. The last PDF stays behind
 * "Shkarko ofertën"; its object URL is released when replaced or on
 * leaving the screen.
 */
export function useOfferPdf() {
  const [file, setFile] = useState<OfferFile | null>(null);
  const [blocked, setBlocked] = useState(false);
  const fileUrl = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (fileUrl.current) URL.revokeObjectURL(fileUrl.current);
    },
    [],
  );

  const begin = () => {
    const tab = openPendingTab();
    setBlocked(false);
    return {
      done: (pdf: IDownloadedFile) => {
        if (fileUrl.current) URL.revokeObjectURL(fileUrl.current);
        const url = URL.createObjectURL(pdf.blob);
        fileUrl.current = url;
        setFile({ url, fileName: pdf.fileName });
        if (tab && !tab.closed) tab.location.href = url;
        else setBlocked(true);
      },
      fail: () => tab?.close(),
    };
  };

  return { begin, file, blocked };
}
