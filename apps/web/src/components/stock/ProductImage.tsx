import { UnstyledButton } from '@mantine/core';
import { IconPackage } from '@tabler/icons-react';
import { useState } from 'react';
import { IconTile } from '@/components/common';
import type { ProductCategory } from '@/interfaces';
import { apiFileUrl } from '@/utils';
import CategoryIcon from './CategoryIcon';
import ProductPhotoViewer from './ProductPhotoViewer';

type ProductImageSize =
  'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'hero' | 'cover' | 'banner';

type ProductImageProps = {
  /** The API's signed link (relative); null shows the category icon. */
  imageUrl: string | null | undefined;
  /** The product's name: the photo's alt text. */
  name: string;
  /** For the fallback icon; without it, a plain box icon. */
  category?: ProductCategory | null;
  /** sm 32 · md 40 · lg 48 (default) · xl 64 · 2xl 80 · hero 112/144px · cover: the full width, square · banner: the full width, 4:3. */
  size?: ProductImageSize;
  /** Tapping opens the photo full size, with its credit. */
  zoomable?: boolean;
  /** Shown under the photo in the full-size view. */
  credit?: string | null;
  className?: string;
};

// The box is fixed per size, so nothing moves while the photo loads.
const BOX: Record<ProductImageSize, string> = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-10 w-10 rounded-lg',
  lg: 'h-12 w-12 rounded-xl',
  xl: 'h-16 w-16 rounded-xl',
  '2xl': 'h-20 w-20 rounded-xl',
  hero: 'h-28 w-28 rounded-2xl sm:h-36 sm:w-36',
  cover: 'aspect-square w-full rounded-xl',
  banner: 'aspect-[4/3] w-full rounded-xl',
};

/** The fallback tile: the largest IconTile is xl (64px). */
const TILE: Record<ProductImageSize, 'sm' | 'md' | 'lg' | 'xl'> = {
  sm: 'sm',
  md: 'md',
  lg: 'lg',
  xl: 'xl',
  '2xl': 'xl',
  hero: 'xl',
  cover: 'xl',
  banner: 'xl',
};

const Fallback = ({
  category,
  size,
}: {
  category?: ProductCategory | null;
  size: ProductImageSize;
}) =>
  category ? (
    <CategoryIcon category={category} size={TILE[size]} />
  ) : (
    <IconTile icon={IconPackage} tone='neutral' size={TILE[size]} />
  );

/**
 * A product's photo in a fixed square (cropped to fill it), or its
 * category icon when it has none or the photo can't be loaded.
 */
const ProductImage = ({
  imageUrl,
  name,
  category,
  size = 'lg',
  zoomable = false,
  credit,
  className = '',
}: ProductImageProps) => {
  // Remembers which link failed, so a new photo is tried again.
  const [failed, setFailed] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const src = imageUrl ? apiFileUrl(imageUrl) : null;

  if (!src || failed === src) {
    const big =
      size === '2xl' ||
      size === 'hero' ||
      size === 'cover' ||
      size === 'banner';
    return big ? (
      <span
        className={`flex shrink-0 items-center justify-center bg-surface-muted ring-1 ring-line ${BOX[size]} ${className}`}
      >
        <Fallback category={category} size={size} />
      </span>
    ) : (
      <Fallback category={category} size={size} />
    );
  }

  const box = `relative block shrink-0 overflow-hidden bg-surface-muted ring-1 ring-line ${BOX[size]} ${className}`;
  const img = (
    <img
      src={src}
      alt={name}
      loading='lazy'
      decoding='async'
      draggable={false}
      onError={() => setFailed(src)}
      className='h-full w-full object-cover'
    />
  );

  if (!zoomable) return <span className={box}>{img}</span>;

  return (
    <>
      <UnstyledButton
        className={`${box} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
        aria-label={`Shiko foton e ${name} të plotë`}
        onClick={(e) => {
          // Inside a tappable row or link the photo opens, not the row.
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {img}
      </UnstyledButton>
      <ProductPhotoViewer
        opened={open}
        onClose={() => setOpen(false)}
        src={src}
        name={name}
        credit={credit}
      />
    </>
  );
};

export default ProductImage;
