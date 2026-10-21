import { CloseButton, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { PAGE_INPUT } from './pageInput';
import { cx } from './cx';

type SearchInputProps = {
  value: string;
  onChange: (value: string) => void;
  /** What can be searched: "Kërko: emri, klienti, qyteti…". */
  placeholder: string;
  /** The field's name for screen readers: "Kërko projektin". */
  label: string;
  /** 'lg': 44px tall in 16px type, for phone-first screens (Inxhinieri). */
  size?: 'md' | 'lg';
  /** Width and placement; by default full width on phones, 320px from sm. */
  className?: string;
};

/**
 * THE search field, the same on every page: a rounded pill with a thin
 * outline that sits on the grey page or inside a card, white only while
 * typing, with an ✕ to clear once something is typed.
 */
const SearchInput = ({
  value,
  onChange,
  placeholder,
  label,
  size = 'md',
  className = 'w-full sm:w-80',
}: SearchInputProps) => (
  <TextInput
    type='search'
    size={size === 'lg' ? 'md' : 'sm'}
    radius='xl'
    className={cx('min-w-0', className)}
    classNames={{
      input: cx(
        PAGE_INPUT,
        '[&::-webkit-search-cancel-button]:hidden',
        size === 'lg' ? 'h-11 text-base' : 'max-sm:h-11 max-sm:text-base',
      ),
    }}
    aria-label={label}
    placeholder={placeholder}
    leftSection={<IconSearch size={size === 'lg' ? 18 : 16} aria-hidden />}
    rightSection={
      value ? (
        <CloseButton
          size='sm'
          radius='xl'
          aria-label='Pastro kërkimin'
          onClick={() => onChange('')}
        />
      ) : null
    }
    value={value}
    onChange={(e) => onChange(e.currentTarget.value)}
  />
);

export default SearchInput;
