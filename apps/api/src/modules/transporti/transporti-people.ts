import { receivesAny } from './transporti-access';
import { TransportiContext } from './transporti.guard';
import { TripRow, Tx } from './transporti-views';

/** A trip's receivers: the requests' receivers and requesters, the site's two. */
export async function tripReceivers(tx: Tx, trip: TripRow) {
  const ids = new Set<number>();
  for (const r of trip.requests) {
    ids.add(r.receiver.id);
    ids.add(r.requestedBy.id);
  }
  if (trip.projectId) {
    const site = await tx.transportSiteProfile.findUnique({
      where: { projectId: trip.projectId },
      select: { receiverId: true, backupReceiverId: true },
    });
    if (site) {
      ids.add(site.receiverId);
      if (site.backupReceiverId) ids.add(site.backupReceiverId);
    }
  }
  return ids;
}

/** May receive this trip at the truck (and take its site photos). */
export async function canReceiveTrip(
  tx: Tx,
  ctx: TransportiContext,
  trip: TripRow,
) {
  if (receivesAny(ctx.user)) return true;
  return (await tripReceivers(tx, trip)).has(ctx.user.id);
}
