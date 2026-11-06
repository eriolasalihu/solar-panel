import {
  Box,
  Select,
  Text,
  type ComboboxItem,
  type SelectProps,
} from '@mantine/core';
import { useStockProducts } from '@/api/queries';
import { STOCK_TERMS } from '@/config';
import { formatQuantity } from '@/utils';

type ProductSelectProps = Omit<
  SelectProps,
  'data' | 'value' | 'onChange' | 'renderOption'
> & {
  /** The product id as a string ('' for none), like the forms keep it. */
  value: string;
  onChange: (value: string) => void;
};

/**
 * Searchable product picker: by name, code or any of its suppliers; each
 * option says how many can be taken and who supplies it.
 */
const ProductSelect = ({ value, onChange, ...props }: ProductSelectProps) => {
  const { data: products = [], isLoading, isError } = useStockProducts();
  const byId = new Map(products.map((p) => [String(p.id), p]));
  const searchText = (option: ComboboxItem) => {
    const p = byId.get(option.value);
    return [option.label, ...(p?.suppliers.map((s) => s.supplier.name) ?? [])]
      .join(' ')
      .toLowerCase();
  };

  return (
    <Select
      size='md'
      searchable
      placeholder={
        isLoading ? 'Duke u ngarkuar…' : 'Shkruani emrin ose zgjidhni'
      }
      nothingFoundMessage={
        isError ? 'Produktet nuk u ngarkuan' : 'Nuk u gjet asnjë produkt'
      }
      data={products.map((p) => ({
        value: String(p.id),
        label: `${p.name} · ${p.sku}`,
      }))}
      filter={({ options, search }) => {
        const words = search.toLowerCase().trim().split(/\s+/);
        return (options as ComboboxItem[]).filter((o) => {
          const text = searchText(o);
          return words.every((w) => text.includes(w));
        });
      }}
      renderOption={({ option }) => {
        const product = byId.get(option.value);
        return (
          <Box className='py-1'>
            <Text className='text-base'>{option.label}</Text>
            {product && (
              <Text className='text-sm text-secondary'>
                {STOCK_TERMS.free}: {formatQuantity(product.free, product.unit)}
                {' · '}
                {product.suppliers.map((s) => s.supplier.name).join(', ')}
              </Text>
            )}
          </Box>
        );
      }}
      value={value || null}
      onChange={(v) => onChange(v ?? '')}
      {...props}
    />
  );
};

export default ProductSelect;
