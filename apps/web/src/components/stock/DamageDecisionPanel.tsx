import { Box, Button, Text, Textarea } from '@mantine/core';
import { Controller } from 'react-hook-form';
import { DAMAGE_TEXT } from '@/config';
import { useDamageDecision } from '@/hooks';
import type { IDamageReport } from '@/interfaces';
import ChoiceCards from './ChoiceCards';

/**
 * "Vendos", inline in the detail drawer: three choices, a note (needed
 * for returning or writing off), a sentence saying what will happen, and
 * the button in the colour of the choice.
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
      <Controller
        control={control}
        name='decision'
        render={({ field }) => (
          <ChoiceCards
            dense
            label={DAMAGE_TEXT.decisionQuestion}
            options={d.options}
            value={field.value}
            onChange={field.onChange}
            error={errors.decision?.message}
          />
        )}
      />
      {d.chosen && (
        <Textarea
          size='sm'
          classNames={{ input: 'max-sm:text-base' }}
          label={
            d.chosen.needsNote
              ? 'Arsyeja ose shënimi'
              : 'Shënim (nuk është i detyrueshëm)'
          }
          description={
            d.chosen.needsNote
              ? 'P.sh. numri i kthimit te furnitori, ose pse nuk riparohet. Ruhet te historiku.'
              : 'P.sh. kush e riparoi.'
          }
          withAsterisk={d.chosen.needsNote}
          autosize
          minRows={2}
          {...register('note')}
          error={errors.note?.message}
        />
      )}
      <Text aria-live='polite' className='text-[13px] text-secondary'>
        {d.summary}
      </Text>
      <Button
        type='submit'
        color={d.submitColor}
        loading={d.saving}
        className='max-sm:h-11'
      >
        {d.submitLabel}
      </Button>
    </Box>
  );
};

export default DamageDecisionPanel;
