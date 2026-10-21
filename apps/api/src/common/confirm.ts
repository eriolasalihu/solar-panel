import { BadRequestException } from '@nestjs/common';

export const CONFIRM_MESSAGE =
  'Kërkohet konfirmimi: ky veprim nuk kthehet lehtë.';

/**
 * Irreversible actions (closing a phase, deactivating a worker, cancelling
 * a shipment, deleting a project) need `confirm: true` from the app's
 * confirmation dialog; otherwise 400.
 */
export function assertConfirmed(confirm: unknown) {
  if (confirm !== true) throw new BadRequestException(CONFIRM_MESSAGE);
}
