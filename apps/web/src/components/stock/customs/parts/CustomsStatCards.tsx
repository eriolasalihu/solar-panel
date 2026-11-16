import { Box, Text } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { Card } from '@/components/common';
import { cx } from '@/components/common/cx';
import {
  customsDue,
  kwpOf,
  quantitiesOf,
  totalQuantities,
} from '../model/customsMath';
import { countOf, eurWhole, kwp, num, pieces } from '../model/customsText';
import { waitingProjects } from '../model/customsView';
import type { CustomsState } from '../model/types';

interface CustomsStatCardsProps {
  state: CustomsState;
  /** The fourth card (€) is for Admin and Financa only. */
  seesAmounts: boolean;
}

interface StatProps {
  label: string;
  value: string;
  note: string;
}

const Stat = ({ label, value, note }: StatProps) => (
  <Card padding='none' className='px-5 py-4'>
    <Text className='text-sub font-medium text-secondary'>{label}</Text>
    <Text className='mt-0.5 text-[28px] font-extrabold leading-tight tracking-tightest text-default'>
      {value}
    </Text>
    <Text className='mt-0.5 text-caption text-secondary'>{note}</Text>
  </Card>
);

/** How much is in customs, how much is free, how much is held, and the duty. */
const CustomsStatCards = ({ state, seesAmounts }: CustomsStatCardsProps) => {
  const total = totalQuantities(state);
  const totalKwp = state.products.reduce(
    (sum, p) => sum + kwpOf(quantitiesOf(p.id, state).inCustoms, p.watts),
    0,
  );
  const waiting = new Set(waitingProjects(state).map((w) => w.project.id)).size;
  return (
    <Box
      className={cx(
        'grid grid-cols-1 gap-3 sm:grid-cols-2',
        seesAmounts ? 'xl:grid-cols-4' : 'xl:grid-cols-3',
      )}
    >
      <Stat
        label='Në doganë'
        value={pieces(total.inCustoms)}
        note={`${kwp(totalKwp)} · ${countOf(state.products.length, 'produkt', 'produkte')}`}
      />
      <Stat
        label='I lirë për dërgim'
        value={pieces(total.free)}
        note='pa rezervim projekti'
      />
      <Stat
        label='Rezervuar për projekte'
        value={pieces(total.reserved)}
        note={
          waiting === 1
            ? '1 projekt pret material'
            : `${num(waiting)} projekte presin material`
        }
      />
      {seesAmounts && (
        <Box className='rounded-card bg-navy px-5 py-4 text-on-navy shadow-card'>
          <Text className='flex items-center gap-1.5 text-sub font-medium text-on-navy'>
            <IconLock size={15} aria-hidden />
            Dogana për t&apos;u paguar
          </Text>
          <Text className='mt-0.5 text-[28px] font-extrabold leading-tight tracking-tightest text-white'>
            {eurWhole(customsDue(state))}
          </Text>
          <Text className='mt-0.5 text-caption text-navy-muted'>
            vlerësim · e shohin vetëm Admin dhe Financa
          </Text>
        </Box>
      )}
    </Box>
  );
};

export default CustomsStatCards;
