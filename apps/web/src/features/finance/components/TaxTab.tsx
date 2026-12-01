import { Box, Button, Text } from '@mantine/core';
import { IconCalendarDue, IconCheck, IconRotate } from '@tabler/icons-react';
import { useState } from 'react';
import {
  Callout,
  Card,
  DayInput,
  EmptyState,
  LoadState,
  SectionHeader,
  StatusPill,
} from '@/components/common';
import type { StatusLook } from '@/config';
import type { TaxDeadline } from '../api/bank';
import { formatFinanceDate } from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useTaxDone, useTaxes, useUpdateTax } from '../queries/bank';

/** Green with time to spare, amber inside a week, red when today or past. */
const lookFor = (t: TaxDeadline): StatusLook => {
  if (t.done) return { label: 'Kryer', tone: 'success', icon: IconCheck };
  if (t.daysLeft < 0) {
    return {
      label: `${-t.daysLeft} ditë më parë`,
      tone: 'danger',
      icon: IconCalendarDue,
    };
  }
  if (t.daysLeft === 0) {
    return { label: 'Sot', tone: 'danger', icon: IconCalendarDue };
  }
  return {
    label: `pas ${t.daysLeft} ditësh`,
    tone: t.daysLeft <= 7 ? 'warning' : 'success',
    icon: IconCalendarDue,
  };
};

/** TVSH & Mbyllja (8.9): only the tax calendar; the rest is Pro-Data. */
const TaxTab = () => {
  const { data = [], isLoading, error } = useTaxes();
  const can = useFinanceCan();
  return (
    <Box className='flex flex-col gap-5'>
      <Card padding='lg'>
        <SectionHeader
          title='Kalendari tatimor'
          description='Afatet e muajit dhe të tre muajve që vijnë. Datat mund t’i ndryshojë kontabilistja.'
          order={3}
          size='sm'
          className='mb-3'
        />
        <LoadState
          loading={isLoading}
          error={error ? 'Kalendari nuk u ngarkua.' : null}
          empty={null}
          rows={4}
        >
          {data.length === 0 ? (
            <EmptyState compact icon={IconCalendarDue} title='Asnjë afat'>
              Afatet shtohen vetë çdo muaj.
            </EmptyState>
          ) : (
            <Box className='divide-y divide-line'>
              {data.map((t) => (
                <TaxRow key={t.id} tax={t} canEdit={can.importBank} />
              ))}
            </Box>
          )}
        </LoadState>
      </Card>
      <Callout
        tone='neutral'
        title='TVSH-ja dhe mbyllja e muajit bëhen në Pro-Data.'
      >
        Këtu mbahen vetëm afatet, që të mos harrohen.
      </Callout>
    </Box>
  );
};

const TaxRow = ({
  tax: t,
  canEdit,
}: {
  tax: TaxDeadline;
  canEdit: boolean;
}) => {
  const done = useTaxDone();
  const update = useUpdateTax();
  const [editing, setEditing] = useState(false);
  return (
    <Box className='flex flex-wrap items-center gap-3 py-3'>
      <Box className='min-w-0 flex-1'>
        <Text
          className={`text-sub font-semibold ${t.done ? 'text-secondary' : 'text-default'}`}
        >
          {t.label}
        </Text>
        {editing ? (
          <DayInput
            value={t.dueOn}
            onChange={(v) => {
              if (v && v !== t.dueOn) {
                update.mutate(
                  { id: t.id, dueOn: v },
                  { onSettled: () => setEditing(false) },
                );
              }
            }}
          />
        ) : (
          <Text className='text-caption text-secondary'>
            {formatFinanceDate(t.dueOn)}
            {canEdit && !t.done && (
              <>
                {' · '}
                <button
                  type='button'
                  className='text-primary underline'
                  onClick={() => setEditing(true)}
                >
                  ndrysho datën
                </button>
              </>
            )}
          </Text>
        )}
      </Box>
      <StatusPill look={lookFor(t)} size='sm' />
      {canEdit && (
        <Button
          size='compact-sm'
          variant={t.done ? 'subtle' : 'light'}
          leftSection={
            t.done ? <IconRotate size={14} /> : <IconCheck size={14} />
          }
          loading={done.isPending}
          onClick={() => done.mutate({ id: t.id, done: !t.done })}
        >
          {t.done ? 'Rihap' : 'Shëno të kryer'}
        </Button>
      )}
    </Box>
  );
};

export default TaxTab;
