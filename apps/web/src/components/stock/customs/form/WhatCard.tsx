import { ActionIcon, Box, NumberInput, Text } from '@mantine/core';
import { IconMinus, IconPlus } from '@tabler/icons-react';
import {
  QUICK_QUANTITIES,
  type ReleaseForm,
} from '@/components/stock/customs/hooks';
import {
  type CustomsState,
  type IsoDay,
  kwp,
  num,
  stayText,
} from '@/components/stock/customs/model';
import { Choice, FormCard } from '@/components/stock/customs/form';

interface WhatCardProps {
  form: ReleaseForm;
  state: CustomsState;
  today: IsoDay;
}

/** Card 1: which product leaves customs, and how many pieces. */
const WhatCard = ({ form, state, today }: WhatCardProps) => {
  const { values, limit, product } = form;
  const first = form.takenFrom[0];
  const firstShipment = state.shipments.find(
    (s) => s.number === first?.shipment,
  );
  return (
    <FormCard number={1} title='Çka del nga dogana?'>
      <Box
        role='radiogroup'
        aria-label='Produkti'
        className='grid gap-3 sm:grid-cols-2'
      >
        {state.products.map((p) => (
          <Choice
            key={p.id}
            selected={p.id === values.productId}
            onSelect={() => form.setProduct(p.id)}
          >
            <Text className='text-lead font-bold text-default'>{p.name}</Text>
            <Text className='text-caption text-secondary'>
              <span className='font-mono'>{p.sku}</span> ·{' '}
              {num(form.freeOf(p.id))} të lira në doganë
            </Text>
          </Choice>
        ))}
      </Box>

      <Text className='mb-1.5 mt-4 text-sub font-medium text-secondary'>
        Sasia (copë)
      </Text>
      <Box className='flex flex-wrap items-center gap-2'>
        <ActionIcon
          variant='default'
          size={44}
          radius={13}
          aria-label='Më pak, 50 copë'
          disabled={values.quantity === 0}
          onClick={() => form.stepQuantity(-1)}
        >
          <IconMinus size={18} />
        </ActionIcon>
        <NumberInput
          aria-label='Sasia (copë)'
          className='w-[110px]'
          classNames={{ input: 'text-center text-lead font-bold' }}
          hideControls
          allowDecimal={false}
          allowNegative={false}
          min={0}
          max={limit}
          clampBehavior='strict'
          thousandSeparator='.'
          decimalSeparator=','
          value={values.quantity}
          onChange={(v) => form.setQuantity(Number(v))}
        />
        <ActionIcon
          variant='default'
          size={44}
          radius={13}
          aria-label='Më shumë, 50 copë'
          disabled={values.quantity >= limit}
          onClick={() => form.stepQuantity(1)}
        >
          <IconPlus size={18} />
        </ActionIcon>
        <Box
          role='group'
          aria-label='Sasi të shpejta'
          className='ml-2 flex flex-wrap gap-2'
        >
          {QUICK_QUANTITIES.map((quick) => (
            <Choice
              key={quick}
              kind='chip'
              as='toggle'
              selected={values.quantity === quick}
              disabled={quick > limit}
              onSelect={() => form.setQuantity(quick)}
            >
              {num(quick)}
            </Choice>
          ))}
          <Choice
            kind='chip'
            as='toggle'
            selected={limit > 0 && values.quantity === limit}
            disabled={limit === 0}
            onSelect={() => form.setQuantity(limit)}
          >
            Krejt të lirat ({num(limit)})
          </Choice>
        </Box>
      </Box>

      <Box
        aria-live='polite'
        className='mt-4 flex flex-wrap gap-x-6 gap-y-1 rounded-tile bg-surface-muted px-4 py-3 text-sub text-secondary'
      >
        {product?.watts != null && (
          <Text inherit>
            Fuqia: <b className='font-bold text-default'>{kwp(form.kwp)}</b>
          </Text>
        )}
        <Text inherit>
          Mbeten në doganë:{' '}
          <b className='font-bold text-default'>
            {num(form.remaining)} të lira
          </b>
        </Text>
        {first && (
          <Text inherit>
            Merret nga:{' '}
            <b className='font-bold text-default'>
              <span className='font-mono'>{first.shipment}</span>
              {firstShipment &&
                ` · ${stayText(firstShipment.arrivedOn, today)}`}
              {form.takenFrom.length > 1 &&
                ` · +${form.takenFrom.length === 2 ? '1 dërgesë tjetër' : `${form.takenFrom.length - 1} dërgesa të tjera`}`}
            </b>
          </Text>
        )}
      </Box>
    </FormCard>
  );
};

export default WhatCard;
