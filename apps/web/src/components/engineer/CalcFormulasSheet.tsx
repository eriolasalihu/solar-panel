import { Box, Text } from '@mantine/core';
import type { ICalcParams, ISolarCalcResult } from '@/interfaces';
import { calcFormulaRows } from '@/utils';
import { InfoSheet } from '@/components/engineer';

type CalcFormulasSheetProps = {
  opened: boolean;
  onClose: () => void;
  result: ISolarCalcResult;
  input: Parameters<typeof calcFormulaRows>[1];
  params: ICalcParams;
  progress: Parameters<typeof calcFormulaRows>[3];
};

/** "Si llogaritet?": the 13 formulas in words, with this result's numbers. */
const CalcFormulasSheet = ({
  opened,
  onClose,
  result,
  input,
  params,
  progress,
}: CalcFormulasSheetProps) => (
  <InfoSheet opened={opened} onClose={onClose} title='Si llogaritet?'>
    <Box component='ol' className='flex flex-col gap-3'>
      {calcFormulaRows(result, input, params, progress).map((row, i) => (
        <Box component='li' key={row.name} className='flex gap-3'>
          <span
            aria-hidden
            className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-on-accent'
          >
            {i + 1}
          </span>
          <Box className='min-w-0'>
            <Text className='text-base font-semibold text-default'>
              <span className='sr-only'>{i + 1}. </span>
              {row.name}
            </Text>
            <Text className='text-sm text-secondary'>{row.formula}</Text>
            <Text className='break-words text-base tabular-nums text-navy-fg'>
              {row.value}
            </Text>
          </Box>
        </Box>
      ))}
    </Box>
  </InfoSheet>
);

export default CalcFormulasSheet;
