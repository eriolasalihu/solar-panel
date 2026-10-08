import { Anchor, Box, Button, Text, Title } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PRODUCT_CATEGORY_LABELS, STOCK_TERMS } from '@/config';
import type { IActivityItem, IStockProduct } from '@/interfaces';
import { stockProductPath } from '@/routes/paths';
import { formatDayLabel, formatQuantity } from '@/utils';
import { Card, DetailRows } from '@/components/common';
import ActivityList from './ActivityList';
import ProductActions from './ProductActions';
import ProductImage from './ProductImage';
import ProductPhotoActions from './ProductPhotoActions';
import ProductPhotoCredit from './ProductPhotoCredit';
import ProductStockFigures from './ProductStockFigures';

type ProductProfileCardProps = {
  product: IStockProduct;
  /** Recent movements and requests; the section is left out when absent. */
  activity?: IActivityItem[];
  /** On lists: a link to the product's own page. */
  withLink?: boolean;
};

/** "Depoja dhe furnitori": where it lies, who supplies it, what's coming. */
const storageRows = (p: IStockProduct) => {
  const rows: { label: string; value: ReactNode }[] = [];
  const place = [p.warehouse?.name, p.location].filter(Boolean).join(' · ');
  if (place) rows.push({ label: 'Lokacioni', value: place });
  if (p.packaging) rows.push({ label: 'Paketimi', value: p.packaging });
  rows.push({
    label: 'Furnitori',
    value: `${p.supplier.name} · ${p.supplier.country}`,
  });
  if (p.storageNote) {
    rows.push({
      label: 'Kujdes',
      value: <span className='text-warning-fg'>{p.storageNote}</span>,
    });
  }
  if (p.lastIn) {
    rows.push({
      label: 'Hyri në depo së fundi',
      value: `${formatDayLabel(p.lastIn.occurredAt)} · ${formatQuantity(p.lastIn.quantity, p.unit)}`,
    });
  }
  if (p.inTransit > 0) {
    rows.push({
      label: STOCK_TERMS.inTransit,
      value: `${formatQuantity(p.inTransit, p.unit)}${p.nextArrival ? ` · pritet ${formatDayLabel(p.nextArrival)}` : ''}`,
    });
  }
  if (p.requested > 0) {
    rows.push({
      label: STOCK_TERMS.requested,
      value: formatQuantity(p.requested, p.unit),
    });
  }
  return rows;
};

// One product, built for people who use the app rarely: a big name, the
// status in words with the quantity that can be taken, large actions right
// under it, then the details and recent activity.
const ProductProfileCard = ({
  product,
  activity,
  withLink = false,
}: ProductProfileCardProps) => (
  <Card component='article'>
    <Box className='flex items-center gap-4'>
      <ProductImage
        imageUrl={product.imageUrl}
        name={product.name}
        category={product.category}
        size={withLink ? '2xl' : 'hero'}
        credit={product.imageCredit}
        zoomable
      />
      <Box className='min-w-0 flex-1'>
        <Title order={3} className='text-2xl font-bold text-default'>
          {withLink ? (
            <Anchor
              component={Link}
              to={stockProductPath(product.id)}
              inherit
              className='text-inherit'
            >
              {product.name}
            </Anchor>
          ) : (
            product.name
          )}
        </Title>
        <Text className='text-base text-secondary'>
          {PRODUCT_CATEGORY_LABELS[product.category]} · Kodi{' '}
          <span className='font-mono'>{product.sku}</span>
        </Text>
      </Box>
    </Box>

    {!withLink && (
      <Box className='mt-3 flex flex-col gap-3'>
        <ProductPhotoCredit credit={product.imageCredit} />
        <ProductPhotoActions product={product} />
      </Box>
    )}

    <Box mt='md'>
      <ProductStockFigures product={product} />
    </Box>

    <Box className='mt-5'>
      <ProductActions product={product} />
    </Box>

    <Box className='mt-6 grid gap-6 border-t border-line pt-5 md:grid-cols-2'>
      <DetailRows
        title='Të dhënat teknike'
        rows={product.specs}
        empty='Nuk janë shënuar të dhëna teknike.'
      />
      <DetailRows title='Ku ndodhet dhe nga vjen' rows={storageRows(product)} />
    </Box>

    {activity && (
      <Box mt='lg'>
        <Text className='mb-2 text-base font-semibold text-default'>
          Çka ndodhi së fundi
        </Text>
        {activity.length === 0 ? (
          <Text className='text-base text-secondary'>
            Ende nuk ka hyrë ose dalë asgjë.
          </Text>
        ) : (
          <ActivityList items={activity} showProduct={false} />
        )}
      </Box>
    )}

    {withLink && (
      <Button
        component={Link}
        to={stockProductPath(product.id)}
        mt='lg'
        size='md'
        variant='subtle'
        rightSection={<IconArrowRight size={20} aria-hidden />}
      >
        Shiko historikun e plotë
      </Button>
    )}
  </Card>
);

export default ProductProfileCard;
