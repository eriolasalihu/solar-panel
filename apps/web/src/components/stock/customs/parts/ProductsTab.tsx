import { Box, Button, Collapse, Text } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { IconPackage } from '@tabler/icons-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconTile } from '@/components/common';
import { cx } from '@/components/common/cx';
import { customsRequestPath } from '@/routes/paths';
import { kwp, num, stayText } from '../model/customsText';
import type { Hold, ProductRow } from '../model/customsView';
import type { CustomsRelease, IsoDay } from '../model/types';
import ProductDetail from './ProductDetail';
import QuantityBar from './QuantityBar';

interface ProductsTabProps {
  rows: ProductRow[];
  releases: CustomsRelease[];
  today: IsoDay;
  canRequest: boolean;
  onReserve: (productId: number) => void;
}

const COLUMNS =
  'grid grid-cols-[minmax(190px,1fr)_84px_128px_128px_168px] items-center gap-3 px-5';
const HEAD = 'text-sub font-medium text-secondary';
/** Below this width (px) a product is a stacked card, not a table row. */
const TABLE_MIN_WIDTH = 720;
const CELL_LABEL = 'text-caption text-secondary';

/** "Projekti A · në zhdoganim" / "Projekti B · pa u dërguar" (+ how many more). */
const holdNote = (holds: Hold[]) => {
  const [first, ...others] = holds;
  if (!first) {
    return null;
  }
  const who = first.project?.title ?? 'Për në depo';
  const text = `${who} · ${first.release ? 'në zhdoganim' : 'pa u dërguar'}`;
  return others.length > 0 ? `${text} · +${others.length} tjera` : text;
};

/** One row per product in customs; "Detajet" opens the detail under it. */
const ProductsTab = ({
  rows,
  releases,
  today,
  canRequest,
  onReserve,
}: ProductsTabProps) => {
  const [open, setOpen] = useState<number | null>(rows[0]?.product.id ?? null);
  // A table where there is room for it. On a phone each product is a
  // stacked card instead: the name, the three numbers with their labels
  // side by side, then the buttons across, so nothing scrolls sideways.
  const { ref, width } = useElementSize();
  const stacked = width > 0 && width < TABLE_MIN_WIDTH;
  const role = (name: 'table' | 'row' | 'cell') => (stacked ? undefined : name);
  const navigate = useNavigate();
  return (
    <Box ref={ref} role={role('table')} aria-label='Produktet në doganë'>
      <Box>
        <Box
          role='row'
          className={cx(
            COLUMNS,
            'border-b border-line py-3',
            stacked && '!hidden',
          )}
        >
          <Text role='columnheader' className={HEAD}>
            Produkti
          </Text>
          <Text role='columnheader' className={HEAD}>
            Në doganë
          </Text>
          <Text role='columnheader' className={HEAD}>
            Rezervuar
          </Text>
          <Text role='columnheader' className={HEAD}>
            I lirë
          </Text>
          <Box role='columnheader' aria-label='Veprimet' />
        </Box>
        {rows.map((row) => {
          const { product, quantities, shipments, holds } = row;
          const isOpen = open === product.id;
          const oldest = shipments[0];
          const note = holdNote(holds);
          const inRelease = holds.some((h) => h.release);
          const detailId = `customs-detail-${product.id}`;
          return (
            <Box key={product.id} className='border-b border-line'>
              <Box
                role={role('row')}
                className={
                  stacked ? 'flex flex-col gap-3 px-4 py-4' : `${COLUMNS} py-4`
                }
              >
                <Box
                  role={role('cell')}
                  className='flex min-w-0 items-center gap-3'
                >
                  <IconTile icon={IconPackage} tone='primary' size='md' />
                  <Box className='min-w-0'>
                    <Text className='text-lead font-bold text-default'>
                      {product.name}
                    </Text>
                    <Text className='text-caption text-secondary'>
                      <span className='font-mono font-semibold'>
                        {product.sku}
                      </span>
                      {oldest && (
                        <>
                          {' · '}
                          <span className='font-mono'>{oldest.number}</span>
                          {' · '}
                          {stayText(oldest.arrivedOn, today)}
                        </>
                      )}
                    </Text>
                  </Box>
                </Box>
                <Box
                  role='presentation'
                  className={
                    stacked
                      ? 'grid grid-cols-3 gap-3 rounded-tile bg-surface-muted p-3'
                      : 'contents'
                  }
                >
                  <Box role={role('cell')}>
                    {stacked && <Text className={CELL_LABEL}>Në doganë</Text>}
                    <Text className='text-lead font-bold text-default'>
                      {num(quantities.inCustoms)}
                    </Text>
                    {product.watts !== null && (
                      <Text className='text-caption text-secondary'>
                        {kwp(row.kwp)}
                      </Text>
                    )}
                  </Box>
                  <Box role={role('cell')}>
                    {stacked && <Text className={CELL_LABEL}>Rezervuar</Text>}
                    <Text className='text-lead font-bold text-default'>
                      {num(quantities.reserved)}
                    </Text>
                    {note && !stacked && (
                      <Text
                        className={`text-caption ${inRelease ? 'font-semibold text-warning-fg' : 'text-secondary'}`}
                      >
                        {note}
                      </Text>
                    )}
                  </Box>
                  <Box role={role('cell')}>
                    {stacked && <Text className={CELL_LABEL}>I lirë</Text>}
                    <Text className='text-lead font-bold text-default'>
                      {num(quantities.free)}
                    </Text>
                    <QuantityBar quantities={quantities} />
                  </Box>
                </Box>
                {stacked && note && (
                  <Text
                    className={`-mt-1 text-caption ${inRelease ? 'font-semibold text-warning-fg' : 'text-secondary'}`}
                  >
                    Rezervuar: {note}
                  </Text>
                )}
                <Box
                  role={role('cell')}
                  className={
                    stacked
                      ? 'flex gap-2 [&>*]:flex-1'
                      : 'flex justify-end gap-2'
                  }
                >
                  {canRequest && (
                    <Button
                      size='sm'
                      disabled={quantities.free === 0}
                      onClick={() =>
                        void navigate(
                          customsRequestPath({ productId: product.id }),
                        )
                      }
                    >
                      Dërgo
                    </Button>
                  )}
                  <Button
                    size='sm'
                    variant='default'
                    aria-expanded={isOpen}
                    aria-controls={detailId}
                    onClick={() => setOpen(isOpen ? null : product.id)}
                  >
                    Detajet
                  </Button>
                </Box>
              </Box>
              <Collapse in={isOpen} id={detailId}>
                <ProductDetail
                  row={row}
                  releases={releases}
                  today={today}
                  canRequest={canRequest}
                  onReserve={() => onReserve(product.id)}
                />
              </Collapse>
            </Box>
          );
        })}
        <Text className='px-5 py-3 text-caption text-secondary'>
          Duke shfaqur {rows.length > 0 ? `1–${rows.length}` : '0'} nga{' '}
          {rows.length}
        </Text>
      </Box>
    </Box>
  );
};

export default ProductsTab;
