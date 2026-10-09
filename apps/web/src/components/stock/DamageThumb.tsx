import { IconPackage } from '@tabler/icons-react';
import { useState } from 'react';
import { IconTile } from '@/components/common';
import type { IDamageReport } from '@/interfaces';
import { apiFileUrl, damageCover } from '@/utils';

type DamageThumbProps = {
  report: IDamageReport;
  /** sm 36px (lists) · table 40px (table rows, like ProductImage md) · md 44px (phone rows). */
  size?: 'sm' | 'table' | 'md';
};

const BOX = { sm: 'h-9 w-9', table: 'h-10 w-10', md: 'h-11 w-11' } as const;

/**
 * A report's small picture in a list: its first damage photo, else the
 * product's photo, else a box icon.
 */
const DamageThumb = ({ report, size = 'sm' }: DamageThumbProps) => {
  const cover = damageCover(report);
  const [failed, setFailed] = useState<string | null>(null);

  if (cover.kind === 'none' || failed === cover.url) {
    return (
      <IconTile
        icon={IconPackage}
        tone='neutral'
        size={size === 'sm' ? 'sm' : 'md'}
        className={`${BOX[size]} rounded-lg`}
      />
    );
  }
  return (
    <span
      className={`${BOX[size]} block shrink-0 overflow-hidden rounded-lg bg-surface-muted ring-1 ring-line`}
    >
      <img
        src={apiFileUrl(cover.url)}
        alt={
          cover.kind === 'damage'
            ? `Foto e dëmit: ${report.product.name}`
            : report.product.name
        }
        loading='lazy'
        decoding='async'
        draggable={false}
        onError={() => setFailed(cover.url)}
        className='h-full w-full object-cover'
      />
    </span>
  );
};

export default DamageThumb;
