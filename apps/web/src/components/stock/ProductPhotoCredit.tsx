import { Anchor, Text } from '@mantine/core';

type ProductPhotoCreditProps = {
  /** "Foto: {author} · {license} · {source}"; nothing is shown when null. */
  credit: string | null | undefined;
  /** White text, for the black photo viewer. */
  onDark?: boolean;
  className?: string;
};

/** The source's host as a short link text: commons.wikimedia.org. */
const linkText = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/**
 * Who took a licensed photo, under which licence, and where it comes from
 * (the source as a link). Photos uploaded in the app have no credit.
 */
const ProductPhotoCredit = ({
  credit,
  onDark = false,
  className = '',
}: ProductPhotoCreditProps) => {
  if (!credit) return null;
  const parts = credit.split(' · ');
  const last = parts.at(-1) ?? '';
  const source = /^https?:\/\//.test(last) ? last : null;
  const text = (source ? parts.slice(0, -1) : parts).join(' · ');

  return (
    <Text
      className={`text-sm ${onDark ? 'text-white/80' : 'text-secondary'} ${className}`}
    >
      {text}
      {source && (
        <>
          {' · '}
          <Anchor
            href={source}
            target='_blank'
            rel='noopener noreferrer'
            className={`text-sm underline ${onDark ? 'text-white' : 'text-primary-fg'}`}
          >
            {linkText(source)}
          </Anchor>
        </>
      )}
    </Text>
  );
};

export default ProductPhotoCredit;
