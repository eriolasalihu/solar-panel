// Who may do what on a release, as plain functions (the spec's table "Who
// sees and does what"). The hook useCustomsAccess feeds them the logged-in
// person.

import { canCancel } from './customsMath';
import type { CustomsRelease } from './types';

/** The logged-in person, as the customs rules see them. */
export interface CustomsPerson {
  id: number | null;
  /** First name, as releases name people in this round. */
  name: string;
  isAdmin: boolean;
  /** The stock manager (Besi) or an admin. */
  managesStock: boolean;
  /** Financa (Erza): pays customs and enters the DUD. */
  isFinance: boolean;
}

/** Amounts in € are for Admin and Financa only. */
export const seesAmounts = (person: CustomsPerson) =>
  person.isAdmin || person.isFinance;

/** It is this person's turn on the release's current step. */
export function isTurnOf(
  person: CustomsPerson,
  release: CustomsRelease,
): boolean {
  if (release.status !== 'open') {
    return false;
  }
  const asked = person.id !== null && release.requestedBy.id === person.id;
  switch (release.currentStep) {
    case 2:
      // Nobody approves their own request, admins included.
      return (person.isAdmin || person.managesStock) && !asked;
    case 3:
    case 4:
      return person.isAdmin || person.isFinance;
    case 5:
      return person.isAdmin || person.managesStock;
    case 6:
      if (person.isAdmin) {
        return true;
      }
      return release.destination === 'site'
        ? release.receiver !== null && release.receiver === person.name
        : person.managesStock;
    default:
      return false;
  }
}

/** The one who asked, or an admin, until the goods leave customs. */
export const mayCancel = (person: CustomsPerson, release: CustomsRelease) =>
  canCancel(release) &&
  (person.isAdmin ||
    (person.id !== null && release.requestedBy.id === person.id));
