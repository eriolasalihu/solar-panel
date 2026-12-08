import { ForbiddenException } from '@nestjs/common';
import { Prisma, StockRole } from '@prisma/client';
import { kosovoDay } from '../../common/kosovo-time';
import { NotificationsService } from '../notifications/notifications.service';
import { PROFILE_FORBIDDEN } from './employee-profile.access';

// What the profile's services share: one place for the rights check, the
// day in Kosovo and the owners' notice, so the services cannot drift.

export type Tx = Prisma.TransactionClient;

/** 403 with the profile's own message when a right is missing. */
export const must = (allowed: boolean) => {
  if (!allowed) throw new ForbiddenException(PROFILE_FORBIDDEN);
};

/** Today in Kosovo, "yyyy-MM-dd". */
export const profileToday = () => kosovoDay(new Date());

export const firstName = (fullName: string) =>
  fullName.trim().split(/\s+/)[0] ?? '';

/** Tells every active owner, except the one who did it. */
export const notifyOwners = async (
  notifications: NotificationsService,
  tx: Tx,
  exceptUserId: number,
  input: { type: string; title: string; body: string; link: string },
) => {
  const owners = await tx.user.findMany({
    where: { stockRole: StockRole.ADMIN, active: true },
    select: { id: true },
  });
  await notifications.notify(
    tx,
    owners.map((o) => o.id).filter((id) => id !== exceptUserId),
    input,
  );
};
