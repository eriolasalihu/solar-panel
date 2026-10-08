import { ActionIcon, Box, Text } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';
import {
  ENGINEER_BUTTON,
  ENGINEER_TEXT,
  STOCK_LEVEL_TONES,
  STOCK_LEVEL_WORDS,
  STOCK_UNIT_LABELS,
  TONE_DOT_CLASSES,
  TONE_TEXT_CLASSES,
} from '@/config';
import ProductImage from '@/components/stock/ProductImage';
import { ProductCategory, type IEngineerStockItem } from '@/interfaces';
import { formatNumber, freeOf, stockLevel } from '@/utils';
import HintPopover from './HintPopover';

const GRID = 'grid grid-cols-[minmax(0,1fr)_5.5rem_4rem] items-center gap-2';

/** The stock as the engineer needs it: what is free, what is reserved. */
const StockItemList = ({ items }: { items: IEngineerStockItem[] }) => (
  <Box role='table' aria-label='Stoku' className='flex flex-col'>
    <Box
      role='row'
      className={`${GRID} border-b border-line px-4 pb-2 text-sm font-semibold text-secondary`}
    >
      <span role='columnheader'>Artikulli</span>
      <span role='columnheader' className='-my-3 flex items-center justify-end'>
        Lirë
        <HintPopover hint={ENGINEER_TEXT.stockFreeInfo}>
          <ActionIcon
            size={44}
            variant='subtle'
            radius='xl'
            className='-mr-3'
            aria-label='Çka do të thotë «Lirë»?'
            {...ENGINEER_BUTTON.inkText}
          >
            <IconInfoCircle size={18} />
          </ActionIcon>
        </HintPopover>
      </span>
      <span role='columnheader' className='text-right'>
        Rezerv.
      </span>
    </Box>
    {items.map((item) => {
      const level = stockLevel(item);
      const unit = STOCK_UNIT_LABELS[item.unit];
      return (
        <Box
          role='row'
          key={item.id}
          className={`${GRID} min-h-[56px] border-b border-line px-4 py-2 last:border-b-0`}
        >
          <Box role='cell' className='flex min-w-0 items-center gap-2.5'>
            <span className='relative shrink-0'>
              <ProductImage
                imageUrl={item.imageUrl}
                name={item.name}
                category={item.kind && ProductCategory[item.kind]}
                size='sm'
              />
              {/* The level's dot on the photo's corner. */}
              <span
                className={`absolute -bottom-1 -right-1 h-3 w-3 rounded-full ring-2 ring-surface ${TONE_DOT_CLASSES[STOCK_LEVEL_TONES[level]]}`}
                aria-hidden
              />
            </span>
            <Text className='min-w-0 text-base font-medium text-default'>
              {item.name}
              <span className='sr-only'>, {STOCK_LEVEL_WORDS[level]}</span>
              {item.damaged > 0 && (
                <span className='block text-sm font-semibold text-warning-fg'>
                  {formatNumber(item.damaged)} {unit} të dëmtuara
                </span>
              )}
            </Text>
          </Box>
          <Text
            role='cell'
            className={`text-right text-base font-bold tabular-nums ${TONE_TEXT_CLASSES[STOCK_LEVEL_TONES[level]]}`}
          >
            {formatNumber(freeOf(item))} {unit}
          </Text>
          <Text
            role='cell'
            className='text-right text-base tabular-nums text-secondary'
          >
            {formatNumber(item.reserved)}
          </Text>
        </Box>
      );
    })}
  </Box>
);

export default StockItemList;
