import { type ReactNode, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';

/**
 * Raporti v2 (canvas p. 6–7): the page names itself in the navy header
 * instead of a title under it.
 */
export interface ReporterHead {
  /** "Demo · Parku Solar Rahovec" on the home, "8.10 Lidhjet e kabllove" on the form. */
  title: string;
  /** Small line over the title: the project on the form. */
  over?: string | null;
  /** Small line under the title: the date and deadline, the phase progress. */
  under?: ReactNode;
  /** The form: a back chevron and "Raport nga terreni" in the middle. */
  back?: { label: string; onClick: () => void } | null;
  center?: string | null;
}

export interface ReporterOutlet {
  setHead: (head: ReporterHead | null) => void;
}

/**
 * Puts the page's head in the layout while the page is shown. null leaves
 * the head alone, so a page and the form inside it never overwrite each
 * other.
 */
export const useReporterHead = (head: ReporterHead | null, key: string) => {
  const outlet = useOutletContext<ReporterOutlet | undefined>();
  const setHead = outlet?.setHead;
  useEffect(() => {
    if (!setHead || !head) return undefined;
    setHead(head);
    return () => setHead(null);
    // `key` stands for the head's content; the object is new every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setHead, key]);
};
