import { Anchor, Box } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Callout } from '@/components/common';
import type { CalcWarning } from '@/interfaces';
import { stockProductPath } from '@/routes/paths';
import { calcWarningSentence } from '@/utils';

const keyOf = (w: CalcWarning) =>
  w.kind === 'SPECS' ? `${w.kind}-${w.productId}` : w.kind;

/**
 * What to check before the offer, as plain sentences. Missing Voc/Vmax
 * links to the product at the stock, where they are filled in.
 */
const CalcWarnings = ({ warnings }: { warnings: CalcWarning[] }) =>
  warnings.length === 0 ? null : (
    <Box component='ul' className='flex flex-col gap-2' aria-live='polite'>
      {warnings.map((w) => (
        <li key={keyOf(w)}>
          <Callout tone='warning' className='p-3'>
            {calcWarningSentence(w)}
            {w.kind === 'SPECS' && (
              <>
                {' '}
                <Anchor
                  component={Link}
                  to={stockProductPath(w.productId)}
                  className='-my-3 inline-block py-3 font-semibold text-default underline'
                >
                  Plotësoji te Stoku
                </Anchor>
              </>
            )}
          </Callout>
        </li>
      ))}
    </Box>
  );

export default CalcWarnings;
