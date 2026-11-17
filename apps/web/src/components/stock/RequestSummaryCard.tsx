import { Box, Text } from '@mantine/core';
import type { IStockRequest, ProductCategory } from '@/interfaces';
import { formatDayLabel, formatQuantity, projectPlace } from '@/utils';
import { ProductImage } from '@/components/stock';

/**
 * The request at the top of every request dialog (approve, reject, "U
 * mor"): the product's photo, how many of what in bold, then who asked,
 * for which project and when; the note under it in italics.
 */
const RequestSummaryCard = ({
  request,
  category,
}: {
  request: IStockRequest;
  category?: ProductCategory;
}) => (
  <Box className='flex flex-col gap-2'>
    <Box className='flex items-center gap-3 rounded-xl bg-surface-muted/70 p-3 ring-1 ring-line/60'>
      <ProductImage
        imageUrl={request.product.imageUrl}
        name={request.product.name}
        category={category}
        size='lg'
      />
      <Box className='min-w-0'>
        <Text className='text-base text-default'>
          <span className='font-semibold tabular-nums'>
            {formatQuantity(request.quantity, request.product.unit)}
          </span>{' '}
          {request.product.name}
        </Text>
        <Text className='text-sm text-secondary'>
          {[
            request.requestedBy.fullName,
            request.project && projectPlace(request.project),
            formatDayLabel(request.createdAt),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </Box>
    </Box>
    {request.note && (
      <Text className='px-1 text-sm italic text-secondary'>
        “{request.note}”
      </Text>
    )}
  </Box>
);

export default RequestSummaryCard;
