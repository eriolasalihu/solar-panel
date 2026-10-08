import { useState } from 'react';
import { useCalculationActions } from '@/api/queries';
import type { IEngineerProject, SolarCalculationPayload } from '@/interfaces';
import { useOfferPdf } from './useOfferPdf';

/**
 * "Krijo ofertën PDF" and "Rezervo materialin" for the calculation on the
 * screen (`draft`). The offer opens in a new tab and stays behind
 * "Shkarko ofertën". Reserving needs a project: when the client has none,
 * a picker asks for one first.
 */
export function useCalcActions(
  draft: Omit<SolarCalculationPayload, 'projectId'> | null,
  project: IEngineerProject | undefined,
) {
  const { offer, reserve } = useCalculationActions();
  const pdf = useOfferPdf();
  const [picking, setPicking] = useState(false);

  const createOffer = () => {
    if (!draft) return;
    const tab = pdf.begin();
    offer.mutate(
      { ...draft, projectId: project?.id ?? null },
      { onSuccess: tab.done, onError: tab.fail },
    );
  };

  const reserveFor = (projectId: number) => {
    if (!draft) return;
    reserve.mutate(
      { ...draft, projectId },
      { onSuccess: () => setPicking(false) },
    );
  };

  return {
    createOffer,
    creatingOffer: offer.isPending,
    /** The last offer, to open or save again. */
    offerFile: pdf.file,
    /** The browser didn't open the tab: say so beside "Shkarko". */
    offerBlocked: pdf.blocked,
    reserveMaterial: () =>
      project ? reserveFor(project.id) : setPicking(true),
    reserving: reserve.isPending,
    /** The project picker is open (the client has no project). */
    picking,
    closePicker: () => setPicking(false),
    reserveFor,
  };
}
