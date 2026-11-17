import { Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { TagPill } from '@/components/common';
import { customsReleasePath } from '@/routes/paths';
import {
  type CustomsProduct,
  type CustomsRelease,
  destinationText,
  pieces,
  releaseChip,
} from '@/components/stock/customs/model';
import { StepBar } from '@/components/stock/customs/parts';

interface ReleasesTabProps {
  releases: CustomsRelease[];
  products: CustomsProduct[];
}

/** One card per open release: where it stands and whose turn it is. */
const ReleasesTab = ({ releases, products }: ReleasesTabProps) => (
  <Box className='flex flex-col gap-3 p-4'>
    {releases.length === 0 && (
      <Text className='p-2 text-sub text-secondary'>
        Asnjë dërgesë në lëvizje. Nisni një me «Zhdogano dhe dërgo».
      </Text>
    )}
    {releases.map((release) => {
      const product = products.find((p) => p.id === release.productId);
      const chip = releaseChip(release);
      return (
        <Box
          key={release.number}
          component='article'
          className='rounded-tile border border-line p-4'
        >
          <Box className='flex flex-wrap items-center gap-x-3 gap-y-2'>
            <Text className='font-mono text-lead font-bold text-default'>
              {release.number}
            </Text>
            <TagPill label={chip.label} tone={chip.tone} />
            <Text
              component={Link}
              to={customsReleasePath(release.number)}
              className='ml-auto text-sub font-bold text-primary-fg hover:underline'
            >
              Ndiq dërgesën →
            </Text>
          </Box>
          <Text className='mb-3 mt-1.5 text-sub text-secondary'>
            {pieces(release.quantity)} · {product?.name ?? 'Produkt'} →{' '}
            {destinationText(release)}
          </Text>
          <StepBar release={release} />
        </Box>
      );
    })}
  </Box>
);

export default ReleasesTab;
