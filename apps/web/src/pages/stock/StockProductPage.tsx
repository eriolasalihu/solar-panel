import { Box, Button, Text, Title } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useStockProduct } from '@/api/queries';
import { Card, LoadState, PageCrumbs, StatusPill } from '@/components/common';
import {
  ProductActions,
  ProductDocumentsPanel,
  ProductFigures,
  ProductImage,
  ProductPhotoActions,
  ProductPhotoCredit,
  ProductSuppliersPanel,
  ProductTabs,
  StockActionsProvider,
} from '@/components/stock';
import {
  PRODUCT_CATEGORY_LABELS,
  STOCK_LOAD_ERRORS,
  STOCK_STATUS_HINTS,
  STOCK_STATUS_LOOKS,
} from '@/config';
import { ProductPlacesCard } from '@/features/transporti/components';
import { ROUTE_PATHS } from '@/routes/paths';

// One product's page: a sticky card on the left (photo, name, status, the
// actions), the numbers and the product's tabs on the right.
const StockProductPage = () => {
  const { id } = useParams();
  // Opened from the Doganor list: the back link returns there.
  const fromCustoms = Boolean(
    (useLocation().state as { fromCustoms?: boolean } | null)?.fromCustoms,
  );
  const productId = Number(id);
  const valid = Number.isInteger(productId) && productId > 0;
  const {
    data: product,
    isLoading,
    isError,
  } = useStockProduct(valid ? productId : null);

  return (
    <StockActionsProvider>
      {/* In the dark top bar: «Stoku › Panel solar 550 W». */}
      {product && (
        <PageCrumbs
          items={[
            {
              label: fromCustoms ? 'Stoku doganor' : 'Stoku',
              to: fromCustoms
                ? `${ROUTE_PATHS.STOCK}?stoku=doganor`
                : `${ROUTE_PATHS.STOCK}?tab=products`,
            },
            { label: product.name },
          ]}
        />
      )}
      <Button
        component={Link}
        to={
          fromCustoms
            ? `${ROUTE_PATHS.STOCK}?stoku=doganor`
            : `${ROUTE_PATHS.STOCK}?tab=products`
        }
        size='xs'
        variant='subtle'
        leftSection={<IconArrowLeft size={14} aria-hidden />}
      >
        {fromCustoms ? 'Kthehu te stoku doganor' : 'Kthehu te produktet'}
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
                {/* The photo, its two buttons on the corner, the credit
                    small underneath. */}
                <Box>
                  <Box className='relative'>
                    <ProductImage
                      imageUrl={product.imageUrl}
                      name={product.name}
                      category={product.category}
                      size='banner'
                      credit={product.imageCredit}
                      zoomable
                    />
                    <Box className='absolute right-2 top-2'>
                      <ProductPhotoActions product={product} />
                    </Box>
                  </Box>
                  <ProductPhotoCredit
                    credit={product.imageCredit}
                    className='mt-1 truncate !text-[11px] !text-tertiary'
                  />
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
                    {product.suppliers.length > 1 &&
                      ` +${product.suppliers.length - 1}`}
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
                <ProductPlacesCard productId={product.id} />
                <ProductSuppliersPanel product={product} />
                <ProductDocumentsPanel product={product} />
                <ProductTabs product={product} />
              </Box>
            </Box>
          )}
        </LoadState>
      </Box>
    </StockActionsProvider>
  );
};

export default StockProductPage;
