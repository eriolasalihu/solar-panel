import { ActionIcon, Select, Text } from '@mantine/core';
import { IconMinus, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMyFieldProducts } from '@/api/queries';
import { STOCK_UNIT_LABELS } from '@/config';
import type { DraftNeedLine } from '@/hooks/useFieldReportDraft';

type NeedLinesProps = {
  lines: DraftNeedLine[];
  onChange: (lines: DraftNeedLine[]) => void;
};

const STEP = 'h-14 w-14 shrink-0 rounded-xl';

/**
 * Optional material lines under "Çka nevojitet": pick a product from the
 * list (search by typing), then the quantity with big − / +. After Rroni
 * approves, he can send them to Besi as stock requests with one tap.
 * Hidden when the product list can't be loaded.
 */
const NeedLines = ({ lines, onChange }: NeedLinesProps) => {
  const products = useMyFieldProducts();
  if (!products.data?.length) return null;

  const setQty = (productId: number, quantity: number) =>
    onChange(
      quantity <= 0
        ? lines.filter((l) => l.productId !== productId)
        : lines.map((l) =>
            l.productId === productId ? { ...l, quantity } : l,
          ),
    );

  const add = (id: string | null) => {
    const product = products.data.find((p) => String(p.id) === id);
    if (!product) return;
    if (lines.some((l) => l.productId === product.id)) return;
    onChange([
      ...lines,
      {
        productId: product.id,
        name: product.name,
        unit: STOCK_UNIT_LABELS[product.unit] ?? product.unit,
        quantity: 1,
      },
    ]);
  };

  return (
    <div className='flex flex-col gap-3'>
      {lines.map((line) => (
        <div
          key={line.productId}
          className='flex flex-col gap-2 rounded-xl bg-surface-muted p-3 ring-1 ring-line'
        >
          <Text className='text-lg font-semibold leading-snug text-default'>
            {line.name}
          </Text>
          <div className='flex items-center gap-2'>
            <ActionIcon
              variant='default'
              className={STEP}
              aria-label={`Një më pak: ${line.name}`}
              onClick={() => setQty(line.productId, line.quantity - 1)}
            >
              <IconMinus size={26} />
            </ActionIcon>
            <span className='min-w-0 flex-1 text-center text-2xl font-bold tabular-nums text-default'>
              {line.quantity} {line.unit}
            </span>
            <ActionIcon
              variant='default'
              className={STEP}
              aria-label={`Një më shumë: ${line.name}`}
              onClick={() => setQty(line.productId, line.quantity + 1)}
            >
              <IconPlus size={26} />
            </ActionIcon>
            <ActionIcon
              variant='subtle'
              color='danger'
              className={STEP}
              aria-label={`Hiq ${line.name}`}
              onClick={() => setQty(line.productId, 0)}
            >
              <IconTrash size={24} />
            </ActionIcon>
          </div>
        </div>
      ))}
      <Select
        aria-label='Shto material'
        placeholder='+ Shto material nga magazina'
        searchable
        size='lg'
        value={null}
        onChange={add}
        nothingFoundMessage='Nuk u gjet'
        data={products.data
          .filter((p) => !lines.some((l) => l.productId === p.id))
          .map((p) => ({ value: String(p.id), label: p.name }))}
        comboboxProps={{ withinPortal: true }}
        classNames={{ input: 'h-14 text-lg', option: 'min-h-12 text-lg' }}
      />
    </div>
  );
};

export default NeedLines;
