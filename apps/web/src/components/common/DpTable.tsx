import { ActionIcon, Box, Table, Text } from '@mantine/core';
import { IconChevronRight, IconPencil, IconX } from '@tabler/icons-react';
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react';
import type { TableHeader } from '@/interfaces';
import { cx, EmptyState } from '@/components/common';

type DpTableProps<T> = {
  headers: TableHeader<T>[];
  data: T[];
  getRowKey: (row: T) => string | number;
  loading?: boolean;
  emptyText?: string;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  /** Extra per-row buttons shown before edit/delete, e.g. "Convert". */
  rowActions?: (row: T) => ReactNode;
  /** Below this width the desktop table scrolls sideways. */
  minWidth?: number;
  /** Makes rows open something on click (or Enter), e.g. a detail page. */
  onRowClick?: (row: T) => void;
  /** Screen-reader name of a clickable row, e.g. 'Hap JA Solar 550 W'. */
  rowLabel?: (row: T) => string;
  /**
   * Phones: one compact line per row (photo, name, a short meta line,
   * status) instead of the label/value card; with `onRowClick` a chevron
   * says it opens. Row actions are left to what the row opens.
   */
  mobileRow?: (row: T) => ReactNode;
  /**
   * The header row stays under the app bar while the page scrolls. The
   * table then doesn't scroll sideways: hide minor columns on narrower
   * screens through their header `className`.
   */
  stickyHeader?: boolean;
  /**
   * Inside a card of its own (a toolbar above it): from `md` up no frame
   * of the table's own, a tinted header row and, on clickable rows, a
   * chevron at the end. Phones keep their cards.
   */
  embedded?: boolean;
};

type RowActionsProps<T> = Pick<
  DpTableProps<T>,
  'onEdit' | 'onDelete' | 'rowActions'
> & {
  row: T;
};

function RowActions<T>({
  row,
  onEdit,
  onDelete,
  rowActions,
}: RowActionsProps<T>) {
  return (
    <Box className='flex items-center justify-end gap-3'>
      {rowActions?.(row)}
      {onDelete && (
        <ActionIcon
          aria-label='Fshi'
          variant='transparent'
          className='rounded-[10px] border border-danger-line p-1'
          onClick={() => onDelete(row)}
        >
          <IconX size={16} className='text-danger-fg' />
        </ActionIcon>
      )}
      {onEdit && (
        <ActionIcon
          aria-label='Ndrysho'
          variant='transparent'
          className='rounded-[10px] border border-primary/30 p-1'
          onClick={() => onEdit(row)}
        >
          <IconPencil size={16} className='text-primary-fg' />
        </ActionIcon>
      )}
    </Box>
  );
}

/** Under the app bar (AdminLayout's header). */
const STICKY_OFFSET = 'calc(66px + env(safe-area-inset-top))';

/**
 * Scrolls sideways under `minWidth`; a sticky header needs the page to
 * scroll instead, so then it's a plain box.
 */
const TableFrame = ({
  sticky,
  minWidth,
  embedded,
  children,
}: {
  sticky: boolean;
  minWidth: number;
  embedded: boolean;
  children: ReactNode;
}) =>
  // Embedded: the card around it is the page's. Otherwise a white card
  // with soft corners and shadow around the table; sticky headers need
  // visible overflow, so that frame only rounds.
  embedded ? (
    <Box className='mt-3 hidden md:block'>
      <Table.ScrollContainer minWidth={minWidth}>
        {children}
      </Table.ScrollContainer>
    </Box>
  ) : sticky ? (
    <Box className='mt-4 hidden rounded-card bg-surface shadow-card md:block dark:ring-1 dark:ring-line'>
      {children}
    </Box>
  ) : (
    <Box className='mt-4 hidden overflow-hidden rounded-card bg-surface shadow-card md:block dark:ring-1 dark:ring-line'>
      <Table.ScrollContainer minWidth={minWidth}>
        {children}
      </Table.ScrollContainer>
    </Box>
  );

/**
 * Every data table: a real table from `md` up, cards on phones (the first
 * column is the card's title, the rest label/value lines, so nothing
 * scrolls sideways); optional edit/delete/row actions and clickable rows.
 * No pagination: the API returns full lists.
 */
function DpTable<T>({
  headers,
  data,
  getRowKey,
  loading = false,
  emptyText = 'Nuk u gjet asnjë rezultat',
  onEdit,
  onDelete,
  rowActions,
  minWidth = 640,
  onRowClick,
  rowLabel,
  mobileRow,
  stickyHeader = false,
  embedded = false,
}: DpTableProps<T>): ReactElement {
  const hasActions = Boolean(onEdit || onDelete || rowActions);
  // The chevron column of an embedded table with clickable rows.
  const chevron = embedded && Boolean(onRowClick);
  const colSpan = headers.length + (hasActions ? 1 : 0) + (chevron ? 1 : 0);
  const [titleHeader, ...detailHeaders] = headers;

  const renderCell = (row: T, header: TableHeader<T>): ReactNode =>
    header.render
      ? header.render(row)
      : ((row[header.key as keyof T] as ReactNode) ?? '-');

  // Clickable rows/cards are focusable and open on Enter or Space too.
  // Clicks on a button or link inside the row do their own thing.
  const clickProps = (row: T) =>
    onRowClick && {
      role: 'button',
      tabIndex: 0,
      'aria-label': rowLabel?.(row),
      onClick: (e: MouseEvent) => {
        const inner =
          e.target instanceof Element &&
          e.target.closest('button, a, input, textarea, [role="combobox"]');
        if (!inner) onRowClick(row);
      },
      onKeyDown: (e: KeyboardEvent) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onRowClick(row);
        }
      },
    };
  const clickableClass =
    onRowClick &&
    'cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

  // Nothing to show: the shared empty state instead of an empty table.
  if (!loading && data.length === 0) {
    return <EmptyState compact>{emptyText}</EmptyState>;
  }

  const message = loading
    ? 'Duke u ngarkuar…'
    : data.length === 0
      ? emptyText
      : null;

  return (
    <>
      {/* Phones: cards */}
      <Box className='mt-4 flex flex-col gap-3 md:hidden'>
        {message ? (
          <Text className='rounded-card bg-surface py-6 text-center text-sm text-secondary shadow-card dark:ring-1 dark:ring-line'>
            {message}
          </Text>
        ) : mobileRow ? (
          <Box
            component='ul'
            className='divide-y divide-line overflow-hidden rounded-card bg-surface shadow-card dark:ring-1 dark:ring-line'
          >
            {data.map((row) => (
              <Box
                component='li'
                key={getRowKey(row)}
                {...clickProps(row)}
                className={cx(
                  'flex min-h-[68px] items-center gap-3 px-4 py-3 text-sm active:bg-surface-hover',
                  clickableClass,
                )}
              >
                <Box className='min-w-0 flex-1'>{mobileRow(row)}</Box>
                {onRowClick && (
                  <IconChevronRight
                    size={18}
                    aria-hidden
                    className='shrink-0 text-tertiary'
                  />
                )}
              </Box>
            ))}
          </Box>
        ) : (
          data.map((row) => (
            <Box
              key={getRowKey(row)}
              {...clickProps(row)}
              className={cx(
                'rounded-card bg-surface p-[18px] text-sm shadow-card dark:ring-1 dark:ring-line',
                clickableClass,
              )}
            >
              {/* Edit/delete icons beside the title; the row's own (wider)
                  actions get the card's full width at the bottom. */}
              <Box className='flex items-start justify-between gap-3'>
                <Box className='min-w-0 font-semibold text-default'>
                  {titleHeader && renderCell(row, titleHeader)}
                </Box>
                {(onEdit || onDelete) && (
                  <RowActions row={row} onEdit={onEdit} onDelete={onDelete} />
                )}
              </Box>
              {detailHeaders.length > 0 && (
                <Box
                  component='dl'
                  className='mt-3 grid grid-cols-[auto_minmax(9rem,1fr)] items-baseline gap-x-4 gap-y-2.5'
                >
                  {detailHeaders.map((header) => (
                    <Box key={String(header.key)} className='contents'>
                      <dt className='text-secondary'>{header.label}</dt>
                      <dd className='min-w-0 break-words text-right text-default'>
                        {renderCell(row, header)}
                      </dd>
                    </Box>
                  ))}
                </Box>
              )}
              {rowActions && (
                <Box className='mt-3 border-t border-line pt-3 empty:hidden'>
                  {rowActions(row)}
                </Box>
              )}
            </Box>
          ))
        )}
      </Box>

      {/* Tablet and up: table */}
      <TableFrame sticky={stickyHeader} minWidth={minWidth} embedded={embedded}>
        <Table
          borderColor='rgb(var(--c-line))'
          verticalSpacing='sm'
          highlightOnHover
          stickyHeader={stickyHeader}
          stickyHeaderOffset={STICKY_OFFSET}
          className='w-full bg-surface'
        >
          <Table.Thead
            className={cx(
              'text-caption text-secondary',
              embedded ? '!bg-surface-muted' : '!bg-surface',
            )}
          >
            <Table.Tr>
              {headers.map((header) => (
                <Table.Th
                  key={String(header.key)}
                  className={cx(
                    'px-[18px] font-semibold',
                    embedded ? 'py-2.5' : 'py-3.5',
                    header.className,
                  )}
                >
                  {header.label}
                </Table.Th>
              ))}
              {hasActions && (
                <Table.Th className='px-[18px] py-3.5 text-right font-semibold'>
                  Veprimet
                </Table.Th>
              )}
              {chevron && (
                <Table.Th className='w-12 px-[18px] py-3'>
                  <span className='sr-only'>Hap</span>
                </Table.Th>
              )}
            </Table.Tr>
          </Table.Thead>

          <Table.Tbody className='text-sm text-default'>
            {message ? (
              <Table.Tr>
                <Table.Td
                  colSpan={colSpan}
                  className='py-6 text-center text-secondary'
                >
                  {message}
                </Table.Td>
              </Table.Tr>
            ) : (
              data.map((row) => (
                <Table.Tr
                  key={getRowKey(row)}
                  {...clickProps(row)}
                  className={clickableClass || undefined}
                >
                  {headers.map((header) => (
                    <Table.Td
                      key={String(header.key)}
                      className={cx(
                        'px-[18px]',
                        embedded ? 'py-3' : 'py-4',
                        header.className,
                      )}
                    >
                      {renderCell(row, header)}
                    </Table.Td>
                  ))}
                  {hasActions && (
                    <Table.Td className='whitespace-nowrap px-[18px] py-4'>
                      <RowActions
                        row={row}
                        onEdit={onEdit}
                        onDelete={onDelete}
                        rowActions={rowActions}
                      />
                    </Table.Td>
                  )}
                  {chevron && (
                    <Table.Td className='w-12 px-[18px] py-3 text-right'>
                      <IconChevronRight
                        size={18}
                        aria-hidden
                        className='inline-block text-tertiary'
                      />
                    </Table.Td>
                  )}
                </Table.Tr>
              ))
            )}
          </Table.Tbody>
        </Table>
      </TableFrame>
    </>
  );
}

export default DpTable;
