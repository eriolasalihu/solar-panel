import { Anchor, Box, Text } from '@mantine/core';
import type { TripLine } from '../api/transporti';
import { STORAGE_LINE } from '../text';
import { CheckList, PhoneCard } from './PhoneScreen';

/**
 * Rule 7: the maker's lines for the person at the truck, from the manual
 * of each product on it (Stoku → paketimi), with the manual's link. The
 * general lines read in the panel manuals when no product has its own.
 */
const HandlingCard = ({
  lines,
  fallback,
}: {
  lines: TripLine[];
  fallback: string[];
}) => {
  const own = [...new Set(lines.flatMap((l) => l.product.handling ?? []))];
  const manuals = [
    ...new Map(
      lines
        .filter((l) => l.product.manualUrl)
        .map((l) => [l.product.manualUrl as string, l.product.name]),
    ).entries(),
  ];
  // Rule 7: the lines must come from the manual of the product on the
  // truck; say so when one has none yet.
  const without = [
    ...new Set(
      lines
        .filter((l) => !(l.product.handling ?? []).length)
        .map((l) => l.product.name),
    ),
  ];
  return (
    <PhoneCard title='Rregullat e prodhuesit'>
      <CheckList
        lines={[...(own.length ? own.slice(0, 6) : fallback), STORAGE_LINE]}
      />
      {without.length > 0 && (
        <Text className='mt-2 text-xs text-warning-fg'>
          {without.join(', ')}: pa rregullat e manualit të vet (Stoku →
          paketimi). {own.length ? '' : 'Këto janë rregullat e përgjithshme.'}
        </Text>
      )}
      {manuals.length > 0 && (
        <Box className='mt-2 flex flex-col gap-1'>
          {manuals.map(([url, name]) => (
            <Anchor
              key={url}
              href={url}
              target='_blank'
              rel='noreferrer'
              className='text-sm'
            >
              Manuali · {name}
            </Anchor>
          ))}
        </Box>
      )}
    </PhoneCard>
  );
};

export default HandlingCard;
