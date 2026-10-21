import { Box, Button, Text, Textarea, UnstyledButton } from '@mantine/core';
import { IconCheck, IconInfoCircle } from '@tabler/icons-react';
import { Controller } from 'react-hook-form';
import { IconTile } from '@/components/common';
import {
  DAMAGE_STATUS_LOOKS,
  DAMAGE_TEXT,
  TONE_SURFACE_CLASSES,
} from '@/config';
import { useDamageDecision } from '@/hooks';
import type { IDamageReport } from '@/interfaces';

/** Short names for the tiles; the full ones stay in the status pill. */
const SHORT: Record<string, string> = {
  REPAIRED: 'U riparua',
  RETURNED: 'Te furnitori',
  WRITTEN_OFF: 'Humbje',
};

/**
 * "Vendos": three tiles side by side, each an icon in its colour and a
 * short name (U riparua · Te furnitori · Humbje). The picked one lights up
 * in its colour; then come what it does to the stock, the note (needed
 * for returning or writing off) and the button in that colour.
 */
const DamageDecisionPanel = ({ report }: { report: IDamageReport }) => {
  const d = useDamageDecision(report);
  const {
    control,
    register,
    formState: { errors },
  } = d.form;

  return (
    <Box
      component='form'
      noValidate
      onSubmit={(e) => void d.submit(e)}
      className='flex flex-col gap-3'
    >
      <Text className='text-sm font-semibold text-default'>
        {DAMAGE_TEXT.decisionQuestion}
      </Text>
      <Controller
        control={control}
        name='decision'
        render={({ field }) => (
          <Box
            role='radiogroup'
            aria-label={DAMAGE_TEXT.decisionQuestion}
            className='grid grid-cols-3 gap-2'
          >
            {d.options.map((o) => {
              const look = DAMAGE_STATUS_LOOKS[o.value];
              const on = field.value === o.value;
              return (
                <UnstyledButton
                  key={o.value}
                  role='radio'
                  aria-checked={on}
                  onClick={() => field.onChange(o.value)}
                  className={`relative flex flex-col items-center gap-2 rounded-2xl px-2 py-3 text-center ring-1 transition ${
                    on
                      ? `${TONE_SURFACE_CLASSES[look.tone]} ring-2`
                      : 'bg-surface ring-line hover:bg-surface-hover'
                  } focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary`}
                >
                  {on && (
                    <IconCheck
                      size={14}
                      stroke={3}
                      aria-hidden
                      className='absolute right-2 top-2 text-default'
                    />
                  )}
                  <IconTile icon={look.icon} tone={look.tone} size='md' round />
                  <Text className='text-[13px] font-semibold leading-tight text-default'>
                    {SHORT[o.value] ?? o.label}
                  </Text>
                </UnstyledButton>
              );
            })}
          </Box>
        )}
      />
      {errors.decision?.message && (
        <Text className='text-xs text-danger-fg'>
          {errors.decision.message}
        </Text>
      )}
      {d.chosen && (
        <>
          <Box className='flex gap-2 rounded-xl bg-surface-muted px-3 py-2.5'>
            <IconInfoCircle
              size={16}
              aria-hidden
              className='mt-0.5 shrink-0 text-secondary'
            />
            <Text aria-live='polite' className='text-[13px] text-secondary'>
              {d.summary}
            </Text>
          </Box>
          <Textarea
            size='sm'
            radius='lg'
            classNames={{ input: 'max-sm:text-base' }}
            placeholder={
              d.chosen.needsNote
                ? 'Arsyeja (e detyrueshme): p.sh. numri i kthimit'
                : 'Shënim (nuk është i detyrueshëm): p.sh. kush e riparoi'
            }
            aria-label='Shënim'
            withAsterisk={d.chosen.needsNote}
            autosize
            minRows={2}
            {...register('note')}
            error={errors.note?.message}
          />
          <Button
            type='submit'
            size='md'
            radius='xl'
            color={d.submitColor}
            loading={d.saving}
            leftSection={<IconCheck size={18} aria-hidden />}
          >
            {d.submitLabel}
          </Button>
        </>
      )}
    </Box>
  );
};

export default DamageDecisionPanel;
