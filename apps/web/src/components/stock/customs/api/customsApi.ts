// The customs stock's API, as the screens call it. In this UI round every
// function answers from the mock (customsMock.ts, in memory); round 2
// replaces each body with a request to the back end and keeps the
// signatures, so no screen changes.

import type { StepInput } from '../model/customsMath';
import type {
  CustomsRelease,
  CustomsReservation,
  CustomsState,
  ReleaseRequest,
} from '../model/types';
import {
  MOCK_RECEIVERS,
  mockCancel,
  mockCompleteStep,
  mockDraft,
  mockLoad,
  mockReject,
  mockReserve,
  mockSaveDraft,
  mockSendRequest,
  type RealCustomsInput,
} from './customsMock';

export type { RealCustomsInput };

/** Answers like a request would: a refusal (a thrown error) rejects. */
const answer = <T>(run: () => T) =>
  new Promise<T>((resolve) => {
    resolve(run());
  });

/** Shipments, reservations, releases and settings around the real stock. */
export const loadCustomsState = (
  input: RealCustomsInput,
): Promise<CustomsState> => answer(() => mockLoad(input));

/** Step 1: creates the release ZHD-NNNN and reserves the quantity. */
export const createRelease = (
  request: ReleaseRequest,
): Promise<CustomsRelease> =>
  answer(() => mockSendRequest(request, new Date().toISOString()));

/** Marks a step as done (steps 2 to 6); refused when it is not current. */
export const completeReleaseStep = (
  number: string,
  input: Omit<StepInput, 'at'>,
): Promise<void> =>
  answer(() =>
    mockCompleteStep(number, { ...input, at: new Date().toISOString() }),
  );

/** Step 2: rejected with a reason; the reservation is freed. */
export const rejectReleaseRequest = (
  number: string,
  reason: string,
): Promise<void> => answer(() => mockReject(number, reason));

/** Until the goods leave customs (step 4). */
export const cancelReleaseRequest = (number: string): Promise<void> =>
  answer(() => mockCancel(number));

/** Holds a quantity for a project, before a release is requested. */
export const reserveForProject = (
  reservation: Omit<CustomsReservation, 'id' | 'releaseNumber'>,
): Promise<void> => answer(() => mockReserve(reservation));

/** "Ruaj si draft": keeps one unsent request to come back to. */
export const saveReleaseDraft = (request: ReleaseRequest): Promise<void> =>
  answer(() => mockSaveDraft(request));

/** The saved draft, if any (read when the form opens with nothing chosen). */
export const releaseDraft = (): ReleaseRequest | null => mockDraft();

export const clearReleaseDraft = (): void => mockSaveDraft(null);

/** Who may receive goods on a site (mock list in this round). */
export const siteReceivers = (): string[] => MOCK_RECEIVERS;
