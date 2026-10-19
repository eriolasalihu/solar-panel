import { DetailPanel, StatusPill } from '@/components/common';
import { PRODUCT_CATEGORY_LABELS, STOCK_STATUS_LOOKS } from '@/config';
import type { IStockProduct } from '@/interfaces';
import { stockProductPath } from '@/routes/paths';
import ProductImage from './ProductImage';
import ProductTabs from './ProductTabs';

type StockProductDetailProps = {
  product: IStockProduct;
  /** Closes the panel (phones: back to the list). */
  onClose: () => void;
  /** Inxhinieri's view (see ProductTabs). */
  engineer?: boolean;
};

/**
 * The right side of the products tab: the shared DetailPanel with the
 * product's header and its tabs. Only the open tab loads its data.
 */
const StockProductDetail = ({
  product,
  onClose,
  engineer,
}: StockProductDetailProps) => (
  <DetailPanel
    media={
      <ProductImage
        imageUrl={product.imageUrl}
        name={product.name}
        category={product.category}
        size='lg'
        credit={product.imageCredit}
        zoomable
      />
    }
    title={product.name}
    titleTo={stockProductPath(product.id)}
    meta={
      <>
        <span>
          {PRODUCT_CATEGORY_LABELS[product.category]} · Kodi{' '}
          <span className='font-mono'>{product.sku}</span>
        </span>
        <StatusPill look={STOCK_STATUS_LOOKS[product.status]} size='sm' />
        <span>Furnitori: {product.supplier.name}</span>
      </>
    }
    onClose={onClose}
  >
    <ProductTabs product={product} inPanel engineer={engineer} />
  </DetailPanel>
);

export default StockProductDetail;
