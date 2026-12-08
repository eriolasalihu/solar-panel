import { Box, Button, Skeleton, TextInput } from '@mantine/core';
import { IconCalendarCheck } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { cx, DayInput, Sheet, SheetFooter } from '@/components/common';
import { TONE_CLASSES } from '@/config';
import {
  useAddHoliday,
  useCancelHoliday,
  useConfirmHolidays,
  useHolidays,
} from '../../queries';
import { rangeText } from '../../shared/leaveText';
import { type Close } from '../../shared/form';

export const HolidaysSheet = ({
  opened,
  onClose,
  year,
}: Close & { year: number }) => {
  const { data, isLoading } = useHolidays(year, opened);
  const add = useAddHoliday();
  const remove = useCancelHoliday();
  const confirm = useConfirmHolidays();
  const [onDate, setOnDate] = useState<string | null>(null);
  const [name, setName] = useState('');
  const unconfirmed = useMemo(
    () => (data?.rows ?? []).filter((r) => !r.confirmed).length,
    [data],
  );
  return (
    <Sheet opened={opened} onClose={onClose} title={`Festat zyrtare ${year}`}>
      <Box className='mb-3 text-sm text-secondary'>
        Këto ditë nuk numërohen si ditë pune. Kontrolloni listën çdo janar
        (Bajramet ndryshojnë çdo vit).
      </Box>
      {isLoading ? (
        <Skeleton height={200} />
      ) : (
        <Box component='ul' className='m-0 list-none p-0'>
          {(data?.rows ?? []).map((r) => (
            <Box
              component='li'
              key={r.id}
              className='flex items-center gap-3 border-t border-line py-2.5'
            >
              <span className='w-[120px] shrink-0 text-sm font-semibold'>
                {rangeText(r.onDate, r.onDate)}
              </span>
              <span className='flex-1 text-body'>{r.name}</span>
              {!r.confirmed && (
                <span
                  className={cx(
                    'rounded-md px-2 py-0.5 text-xs font-bold',
                    TONE_CLASSES.warning,
                  )}
                >
                  Pa konfirmuar
                </span>
              )}
              <Button
                variant='subtle'
                color='danger'
                size='compact-sm'
                aria-label={`Hiq ${r.name}`}
                loading={remove.isPending && remove.variables === r.id}
                onClick={() => remove.mutate(r.id)}
              >
                Hiq
              </Button>
            </Box>
          ))}
          {data?.rows.length === 0 && (
            <Box className='py-3 text-sm text-secondary'>
              Asnjë festë për këtë vit.
            </Box>
          )}
        </Box>
      )}
      <Box className='mt-4 grid grid-cols-1 items-end gap-2 sm:grid-cols-[180px_1fr_auto]'>
        <DayInput label='Data' value={onDate} onChange={setOnDate} />
        <TextInput
          label='Emri'
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Button
          size='md'
          variant='default'
          disabled={!onDate || name.trim().length < 2}
          loading={add.isPending}
          onClick={() =>
            onDate &&
            add.mutate(
              { onDate, name: name.trim() },
              {
                onSuccess: () => {
                  setOnDate(null);
                  setName('');
                },
              },
            )
          }
        >
          Shto
        </Button>
      </Box>
      <SheetFooter>
        <Button size='md' variant='default' onClick={onClose}>
          Mbyll
        </Button>
        {unconfirmed > 0 && (
          <Button
            size='md'
            color='navy'
            leftSection={<IconCalendarCheck size={16} aria-hidden />}
            loading={confirm.isPending}
            onClick={() => confirm.mutate(year)}
          >
            Konfirmo listën
          </Button>
        )}
      </SheetFooter>
    </Sheet>
  );
};
