import { IconTile } from '@/components/common';
import {
  PRODUCT_CATEGORY_ICONS,
  PRODUCT_CATEGORY_LABELS,
  PRODUCT_CATEGORY_TONES,
} from '@/config';
import type { ProductCategory } from '@/interfaces';

/** The category's icon (panel, inverter…) on its tinted tile, named for screen readers. */
const CategoryIcon = ({
  category,
  size = 'lg',
}: {
  category: ProductCategory;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) => (
  <IconTile
    icon={PRODUCT_CATEGORY_ICONS[category]}
    tone={PRODUCT_CATEGORY_TONES[category]}
    size={size}
    label={PRODUCT_CATEGORY_LABELS[category]}
  />
);

export default CategoryIcon;
