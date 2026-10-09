import { Box, Button, Text, Title } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link, useParams } from 'react-router-dom';
import { useStockProduct } from '@/api/queries';
import { Card, LoadState, StatusPill } from '@/components/common';
import {
  ProductActions,
  ProductFigures,
  ProductImage,
  ProductPhotoActions,
  ProductPhotoCredit,
  ProductTabs,
  StockActionsProvider,
} from '@/components/stock';
import {
  PRODUCT_CATEGORY_LABELS,
  STOCK_LOAD_ERRORS,
  STOCK_STATUS_HINTS,
  STOCK_STATUS_LOOKS,
} from '@/config';
import { ROUTE_PATHS } from '@/routes/paths';

/** How many recent movements the overview shows; Historiku has them all. */
const RECENT = 8;

// One product's page: a sticky card on the left (photo, name, status, the
// actions), the numbers and the product's tabs on the right.
const StockProductPage = () => {
  const { id } = useParams();
  const productId = Number(id);
  const valid = Number.isInteger(productId) && productId > 0;
  const {
    data: product,
    isLoading,
    isError,
  } = useStockProduct(valid ? productId : null);

  return (
    <StockActionsProvider>
      <Button
        component={Link}
        to={`${ROUTE_PATHS.STOCK}?tab=products`}
        size='xs'
        variant='subtle'
        leftSection={<IconArrowLeft size={14} aria-hidden />}
      >
        Kthehu te produktet
      </Button>

      <Box mt='sm'>
        <LoadState
          loading={valid && isLoading}
          rows={4}
          error={
            !valid
              ? 'Ky produkt nuk ekziston. Kthehuni te produktet dhe zgjidhni një tjetër.'
              : isError
                ? STOCK_LOAD_ERRORS.product
                : null
          }
          empty={null}
        >
          {product && (
            <Box className='grid items-start gap-4 lg:grid-cols-[300px_1fr] 2xl:grid-cols-[340px_1fr]'>
              <Card
                padding='sm'
                component='aside'
                className='flex flex-col gap-3 lg:sticky lg:top-20'
              >
                <ProductImage
                  imageUrl={product.imageUrl}
                  name={product.name}
                  category={product.category}
                  size='cover'
                  credit={product.imageCredit}
                  zoomable
                />
                <Box className='flex flex-col gap-1'>
                  <ProductPhotoCredit
                    credit={product.imageCredit}
                    className='!text-xs'
                  />
                  <ProductPhotoActions product={product} />
                </Box>

                <Box className='border-t border-line pt-3'>
                  <Title
                    order={2}
                    className='text-lg font-semibold leading-snug text-default'
                  >
                    {product.name}
                  </Title>
                  <Text className='text-xs text-secondary'>
                    {PRODUCT_CATEGORY_LABELS[product.category]} · Kodi{' '}
                    <span className='font-mono'>{product.sku}</span> ·{' '}
                    {product.supplier.name}
                  </Text>
                  <Box className='mt-2 flex flex-col items-start gap-1'>
                    <StatusPill
                      look={STOCK_STATUS_LOOKS[product.status]}
                      size='sm'
                    />
                    <Text className='text-xs text-secondary'>
                      {STOCK_STATUS_HINTS[product.status]}
                    </Text>
                  </Box>
                </Box>

                <Box className='border-t border-line pt-3'>
                  <ProductActions product={product} compact />
                </Box>
              </Card>

              <Box className='flex min-w-0 flex-col gap-4'>
                <ProductFigures product={product} />
                <Card padding='none' className='overflow-hidden'>
                  <ProductTabs
                    product={product}
                    activity={product.activity.slice(0, RECENT)}
                  />
                </Card>
              </Box>
            </Box>
          )}
        </LoadState>
      </Box>
    </StockActionsProvider>
  );
};

export default StockProductPage;
