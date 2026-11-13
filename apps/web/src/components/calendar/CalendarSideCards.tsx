import { Box, Collapse, Text, UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconTruck } from '@tabler/icons-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, SectionLabel } from '@/components/common';
import { cx } from '@/components/common/cx';
import type { ICalendarItem } from '@/interfaces';
import { formatDate, pluralize } from '@/utils';

const Row = ({
  item,
  lead,
  onEdit,
}: {
  item: ICalendarItem;
  lead: ReactNode;
  onEdit: (item: ICalendarItem) => void;
}) => {
  const body = (
    <>
      {lead}
      <Box className='min-w-0 flex-1'>
        <Text className='text-sm font-bold leading-snug text-default'>
          {item.title}
        </Text>
        {item.detail && (
          <Text className='truncate text-caption text-secondary'>
            {item.detail}
          </Text>
        )}
      </Box>
    </>
  );
  const row =
    'flex w-full items-center gap-3 rounded-lg py-3 text-left hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
  return (
    <Box component='li'>
      {item.source === 'ENTRY' ? (
        <UnstyledButton className={row} onClick={() => onEdit(item)}>
          {body}
        </UnstyledButton>
      ) : item.link ? (
        <Link to={item.link} className={row}>
          {body}
        </Link>
      ) : (
        <Box className={row}>{body}</Box>
      )}
    </Box>
  );
};

/** Three rows show; the rest fold. */
const FoldList = ({ rows }: { rows: ReactNode[] }) => {
  const [open, setOpen] = useState(false);
  const rest = rows.slice(3);
  return (
    <>
      <Box component='ul' className='divide-y divide-line'>
        {rows.slice(0, 3)}
      </Box>
      {rest.length > 0 && (
        <>
          <Collapse in={open}>
            <Box
              component='ul'
              className='divide-y divide-line border-t border-line'
            >
              {rest}
            </Box>
          </Collapse>
          <UnstyledButton
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className='mt-1 flex min-h-[36px] items-center gap-1.5 rounded-lg px-1 text-sub font-semibold text-primary-fg hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconChevronDown
              size={16}
              aria-hidden
              className={cx('transition-transform', open && 'rotate-180')}
            />
            {open
              ? 'Më pak'
              : rest.length === 1
                ? '+ 1 tjetër'
                : `+ ${rest.length} të tjera`}
          </UnstyledButton>
        </>
      )}
    </>
  );
};

/**
 * "Pa u mbyllur": what is late in the month shown (overdue tasks,
 * deadlines, unpaid invoices, late shipments), the oldest first, each
 * with how many days ago it was due.
 */
export const LateCard = ({
  items,
  onEdit,
}: {
  items: ICalendarItem[];
  onEdit: (item: ICalendarItem) => void;
}) => {
  const late = items
    .filter((i) => i.late && !i.done)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (late.length === 0) return null;
  return (
    <Card component='section' padding='md'>
      <SectionLabel className='mb-1 border-b border-line pb-2.5'>
        Pa u mbyllur · {pluralize(late.length, 'afat', 'afate')}
      </SectionLabel>
      <FoldList
        rows={late.map((item) => {
          const days = Math.max(
            differenceInCalendarDays(new Date(), parseISO(item.date)),
            0,
          );
          return (
            <Row
              key={item.key}
              item={item}
              onEdit={onEdit}
              lead={
                <span
                  className={cx(
                    'flex h-8 min-w-[48px] shrink-0 items-center justify-center rounded-full px-2 text-sub font-bold tabular-nums',
                    days >= 7
                      ? 'bg-danger-soft text-danger-fg'
                      : 'bg-warning-soft text-warning-fg',
                  )}
                >
                  {days} d
                </span>
              }
            />
          );
        })}
      />
    </Card>
  );
};

/** "Mall që vjen": the deliveries still to come in the month shown. */
export const DeliveryCard = ({
  items,
  onEdit,
}: {
  items: ICalendarItem[];
  onEdit: (item: ICalendarItem) => void;
}) => {
  const coming = items
    .filter((i) => i.category === 'DELIVERY' && !i.done)
    .sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Card component='section' padding='md'>
      <Text component='h3' className='text-title text-default'>
        Mall që vjen
      </Text>
      {coming.length === 0 ? (
        <Text className='mt-1.5 text-sub text-secondary'>
          Asgjë e planifikuar në kalendar.
        </Text>
      ) : (
        <Box className='mt-2'>
          <FoldList
            rows={coming.map((item) => (
              <Row
                key={item.key}
                item={item}
                onEdit={onEdit}
                lead={
                  <span className='flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-[11px] bg-info-soft text-info-fg'>
                    <IconTruck size={15} aria-hidden />
                    <span className='text-[11px] font-bold tabular-nums leading-none'>
                      {formatDate(item.date, 'dd.MM')}
                    </span>
                  </span>
                }
              />
            ))}
          />
        </Box>
      )}
    </Card>
  );
};
