import {
  ActionIcon,
  Anchor,
  Box,
  Progress,
  Text,
  Tooltip,
} from '@mantine/core';
import { IconCircleCheck, IconPlus } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { useDamageReports, useStockProducts } from '@/api/queries';
import { Callout, LoadState, Panel } from '@/components/common';
import { ProductImage } from '@/components/stock';
import { isShort, STOCK_LOAD_ERRORS } from '@/config';
import { useStockActions } from '@/hooks';
import { DamageStatus, StockStatus } from '@/interfaces';
import { stockProductPath, stockTabPath } from '@/routes/paths';
import { formatQuantity, pluralize } from '@/utils';

/**
 * "Mungesat": products that ran out or run low (out first). Each row: the
 * photo, the name (whole, it may wrap), a small bar of what is left
 * against the minimum with "0 / 4 copë · Mbaroi", and a round "+" that
 * adds stock. Then damages waiting for a decision, as one link. While
 * loading or after a failed load it says so, never "Asgjë nuk mungon".
 */
const ShortagesPanel = () => {
  const open = useStockActions();
  const { data: products = [], isLoading, isError } = useStockProducts();
  const { data: damages = [] } = useDamageReports({
    status: DamageStatus.REPORTED,
  });
  // Out first, then low.
  const short = products
    .filter(isShort)
    .sort(
      (a, b) =>
        Number(b.status === StockStatus.OUT) -
        Number(a.status === StockStatus.OUT),
    );

  return (
    <Panel title='Mungesat' compact>
      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.products : null}
        empty={
          short.length === 0 && (
            <Callout tone='success' icon={IconCircleCheck}>
              Asgjë nuk mungon në depo.
            </Callout>
          )
        }
      >
        <Box component='ul' className='-my-2 divide-y divide-line'>
          {short.map((p) => {
            const out = p.status === StockStatus.OUT;
            const pct =
              p.minQuantity > 0
                ? Math.min(100, Math.round((p.free / p.minQuantity) * 100))
                : 0;
            return (
              <Box
                component='li'
                key={p.id}
                className='flex items-start gap-3 py-2.5'
              >
                <ProductImage
                  imageUrl={p.imageUrl}
                  name={p.name}
                  category={p.category}
                  size='md'
                />
                <Box className='min-w-0 flex-1'>
                  <Anchor
                    component={Link}
                    to={stockProductPath(p.id)}
                    className='block text-sm font-medium leading-snug text-default'
                    underline='never'
                  >
                    {p.name}
                  </Anchor>
                  <Progress
                    value={Math.max(pct, out ? 0 : 4)}
                    color={out ? 'danger' : 'warning'}
                    size={5}
                    radius='xl'
                    className='mt-1.5'
                    aria-label={`${p.free} nga minimumi ${p.minQuantity}`}
                  />
                  <Text className='mt-1 text-xs text-secondary'>
                    <span className='tabular-nums'>
                      {p.free} / {formatQuantity(p.minQuantity, p.unit)}
                    </span>
                    {' · '}
                    <span
                      className={
                        out
                          ? 'font-semibold text-danger-fg'
                          : 'font-semibold text-warning-fg'
                      }
                    >
                      {out ? 'Mbaroi' : 'Nën minimum'}
                    </span>
                  </Text>
                </Box>
                <Tooltip label='Shto mall në stok'>
                  <ActionIcon
                    size={32}
                    radius='xl'
                    variant='light'
                    aria-label={`Shto mall: ${p.name}`}
                    onClick={() => open({ kind: 'in', productId: p.id })}
                  >
                    <IconPlus size={16} />
                  </ActionIcon>
                </Tooltip>
              </Box>
            );
          })}
        </Box>
      </LoadState>
      {damages.length > 0 && (
        <Anchor
          component={Link}
          to={stockTabPath('damaged')}
          className='mt-3 block rounded-xl bg-warning-soft px-3 py-2 text-sm font-semibold text-warning-fg'
          underline='never'
        >
          {pluralize(damages.length, 'dëmtim pret', 'dëmtime presin')} vendimin
          tuaj →
        </Anchor>
      )}
    </Panel>
  );
};

export default ShortagesPanel;
