import {
  IconAlertTriangle,
  IconBuildingFactory2,
  IconCalendarDown,
  IconHandFinger,
  IconMapPin,
  IconPackage,
  IconTruckDelivery,
} from '@tabler/icons-react';
import type { InfoRow } from '@/components/common';
import { STOCK_TERMS } from '@/config';
import type { IStockProduct } from '@/interfaces';
import { formatDayLabel, formatQuantity } from '@/utils';

/** "Depoja dhe furnitori": where it lies, who supplies it, what's coming. */
export const storageRows = (p: IStockProduct) => {
  const rows: InfoRow[] = [];
  const place = [p.warehouse?.name, p.location].filter(Boolean).join(' · ');
  if (place) rows.push({ label: 'Lokacioni', value: place, icon: IconMapPin });
  if (p.packaging) {
    rows.push({ label: 'Paketimi', value: p.packaging, icon: IconPackage });
  }
  rows.push({
    label: p.suppliers.length > 1 ? 'Furnitorët' : 'Furnitori',
    icon: IconBuildingFactory2,
    value:
      p.suppliers.length > 1
        ? p.suppliers.map((s) => s.supplier.name).join(', ')
        : `${p.supplier.name} · ${p.supplier.country}`,
  });
  if (p.storageNote) {
    rows.push({
      label: 'Kujdes',
      icon: IconAlertTriangle,
      value: <span className='text-warning-fg'>{p.storageNote}</span>,
    });
  }
  if (p.lastIn) {
    rows.push({
      label: 'Hyri në depo së fundi',
      icon: IconCalendarDown,
      value: `${formatDayLabel(p.lastIn.occurredAt)} · ${formatQuantity(p.lastIn.quantity, p.unit)}`,
    });
  }
  if (p.inTransit > 0) {
    rows.push({
      label: STOCK_TERMS.inTransit,
      icon: IconTruckDelivery,
      value: `${formatQuantity(p.inTransit, p.unit)}${p.nextArrival ? ` · pritet ${formatDayLabel(p.nextArrival)}` : ''}`,
    });
  }
  if (p.requested > 0) {
    rows.push({
      label: STOCK_TERMS.requested,
      icon: IconHandFinger,
      value: formatQuantity(p.requested, p.unit),
    });
  }
  return rows;
};
