import { Box, Button, Checkbox, Select, Text } from '@mantine/core';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { useCarrierBills, useMatchBill, useUnmatchBill } from '../queries';
import { tripPath } from '../routes';
import { formatEuro } from '../shared/transporti-load';

/**
 * Erza (blueprint §4 step 6, §7 Financa): a carrier's bill matched to its
 * closed trips. The bills come from Financa (Furnitorët of type «transport
 * & shpedicion»); the difference is the bill (net) minus the confirmed
 * prices of its trips.
 */
const CarrierBills = () => {
  const query = useCarrierBills(true);
  const match = useMatchBill();
  const unmatch = useUnmatchBill();
  const [billId, setBillId] = useState<string | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const data = query.data;
  if (!data) return null;
  const bill = data.bills.find((b) => String(b.id) === billId) ?? null;
  const candidates = data.unmatched.filter(
    (t) =>
      !bill ||
      t.carrierSupplierId === null ||
      t.carrierSupplierId === bill.supplier?.id,
  );
  const pickedCents = candidates
    .filter((t) => picked.includes(t.id))
    .reduce((s, t) => s + t.costCents, 0);

  return (
    <Panel
      title='Faturat e transportuesve'
      description='Përputh faturën me transportet e mbyllura.'
      compact
    >
      <Box className='flex flex-col gap-3'>
        {data.bills.length === 0 ? (
          <Text className='text-sm text-secondary'>
            Asnjë faturë nga një Furnitor i llojit «transport & shpedicion» te
            Financa.
          </Text>
        ) : (
          <Select
            label='Fatura'
            placeholder='Zgjidhni faturën'
            data={data.bills.map((b) => ({
              value: String(b.id),
              label: `${b.supplier?.name ?? ''} · ${b.number} · ${formatEuro(b.netCents)}`,
            }))}
            value={billId}
            onChange={(v) => {
              setBillId(v);
              setPicked([]);
            }}
          />
        )}
        {bill && (
          <Box className='flex flex-col gap-1 rounded-lg bg-surface-muted p-2'>
            <Text className='text-sm'>
              Fatura {formatEuro(bill.netCents)} pa TVSH · transportet{' '}
              {formatEuro(bill.tripsCents)}
            </Text>
            {bill.differenceCents !== null && (
              <Text
                className={`text-sm font-semibold ${bill.differenceCents === 0 ? 'text-success-fg' : 'text-danger-fg'}`}
              >
                {bill.differenceCents === 0
                  ? 'Përputhet.'
                  : `Diferenca ${formatEuro(bill.differenceCents)}`}
              </Text>
            )}
            {bill.trips.map((t) => (
              <Box key={t.id} className='flex items-center justify-between'>
                <Text
                  component={Link}
                  to={tripPath(t.id)}
                  className='text-sm hover:underline'
                >
                  {t.number} · {formatEuro(t.costCents)}
                </Text>
                <Button
                  size='compact-xs'
                  variant='subtle'
                  loading={unmatch.isPending}
                  onClick={() => unmatch.mutate(t.id)}
                >
                  Hiqe
                </Button>
              </Box>
            ))}
          </Box>
        )}
        <Text className='text-xs font-semibold uppercase text-secondary'>
          Të mbyllura, pa faturë ({candidates.length})
        </Text>
        {candidates.slice(0, 12).map((t) => (
          <Checkbox
            key={t.id}
            disabled={!bill}
            checked={picked.includes(t.id)}
            onChange={(e) =>
              setPicked((p) =>
                e.currentTarget.checked
                  ? [...p, t.id]
                  : p.filter((x) => x !== t.id),
              )
            }
            label={`${t.number} · ${t.carrier ?? ''} · ${t.project?.title ?? ''} · ${formatEuro(t.costCents)}`}
          />
        ))}
        {bill && (
          <Button
            disabled={!picked.length}
            loading={match.isPending}
            onClick={() =>
              match.mutate(
                { billId: bill.id, transportIds: picked },
                { onSuccess: () => setPicked([]) },
              )
            }
          >
            Përputh {picked.length || ''}{' '}
            {picked.length ? `· ${formatEuro(pickedCents)}` : ''}
          </Button>
        )}
      </Box>
    </Panel>
  );
};

export default CarrierBills;
