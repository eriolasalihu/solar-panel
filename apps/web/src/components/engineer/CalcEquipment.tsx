import { Box, Select, Text, type ComboboxItem } from '@mantine/core';
import ProductImage from '@/components/stock/ProductImage';
import {
  ProductCategory,
  type ISolarCalcResult,
  type ISolarCatalog,
} from '@/interfaces';
import { formatNumber } from '@/utils';

type CalcEquipmentProps = {
  catalog: ISolarCatalog;
  result: ISolarCalcResult;
  panelId: number | null;
  onPanel: (id: number) => void;
  /** Null: picked automatically. */
  inverterId: number | null;
  onInverter: (id: number | null) => void;
};

type Choice = { id: number; name: string; imageUrl: string | null };

const AUTO = 'auto';

/** The chosen item's photo, small, at the start of the field. */
const Thumb = ({
  item,
  category,
}: {
  item: Choice | undefined;
  category: ProductCategory;
}) =>
  item ? (
    <ProductImage
      imageUrl={item.imageUrl}
      name={item.name}
      category={category}
      size='sm'
    />
  ) : null;

/** One option of the list with its photo. */
const PhotoOption = ({
  option,
  items,
  category,
}: {
  option: ComboboxItem;
  items: Choice[];
  category: ProductCategory;
}) => (
  <Box className='flex min-w-0 items-center gap-3 py-0.5'>
    <Thumb
      item={items.find((i) => String(i.id) === option.value)}
      category={category}
    />
    <Text className='min-w-0 text-base'>{option.label}</Text>
  </Box>
);

/**
 * The panel and the inverter, both from the stock, each with its photo.
 * The inverter is picked by itself (the smallest big enough) until
 * another is chosen.
 */
const CalcEquipment = ({
  catalog,
  result,
  panelId,
  onPanel,
  inverterId,
  onInverter,
}: CalcEquipmentProps) => {
  const panel = catalog.panels.find((p) => p.id === panelId);
  const inverter =
    inverterId === null
      ? catalog.inverters.find((i) => i.id === result.inverter?.id)
      : catalog.inverters.find((i) => i.id === inverterId);

  return (
    <Box className='grid gap-4 sm:grid-cols-2'>
      <Select
        size='md'
        label='Paneli'
        allowDeselect={false}
        data={catalog.panels.map((p) => ({
          value: String(p.id),
          label: `${p.name} · lirë ${formatNumber(p.free)}`,
        }))}
        value={panelId === null ? null : String(panelId)}
        onChange={(v) => v && onPanel(Number(v))}
        leftSection={<Thumb item={panel} category={ProductCategory.PANEL} />}
        leftSectionWidth={panel ? 44 : undefined}
        renderOption={({ option }) => (
          <PhotoOption
            option={option}
            items={catalog.panels}
            category={ProductCategory.PANEL}
          />
        )}
      />
      <Select
        size='md'
        label='Inverteri'
        description={`Duhen ≈ ${formatNumber(result.inverterKwNeeded, 2)} kW AC.`}
        allowDeselect={false}
        data={[
          {
            value: AUTO,
            label: `Automatik${result.inverter && inverterId === null ? ` (${result.inverter.name})` : ''}`,
          },
          ...catalog.inverters.map((i) => ({
            value: String(i.id),
            label: `${i.name} · lirë ${formatNumber(i.free)}`,
          })),
        ]}
        value={inverterId === null ? AUTO : String(inverterId)}
        onChange={(v) => onInverter(!v || v === AUTO ? null : Number(v))}
        leftSection={
          <Thumb item={inverter} category={ProductCategory.INVERTER} />
        }
        leftSectionWidth={inverter ? 44 : undefined}
        renderOption={({ option }) => (
          <PhotoOption
            option={option}
            items={catalog.inverters}
            category={ProductCategory.INVERTER}
          />
        )}
      />
    </Box>
  );
};

export default CalcEquipment;
