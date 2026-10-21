import { Box, Button, Text } from '@mantine/core';
import {
  IconArrowBackUp,
  IconBan,
  IconCircleCheck,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useRestoreTrashItem, useTrashItems } from '@/api/queries';
import {
  DpPageHeader,
  DpTable,
  EmptyState,
  IconTile,
  ItemCell,
  LoadState,
  PersonAvatar,
  SearchInput,
  StatusPill,
} from '@/components/common';
import type { StatusLook } from '@/config';
import type { ITrashItem, TableHeader } from '@/interfaces';
import { formatDate, pluralize, timeAgo } from '@/utils';

/** Can come back / came back / can't (the server says why). */
const lookOf = (item: ITrashItem): StatusLook =>
  item.restoredAt
    ? { label: 'U rikthye', tone: 'success', icon: IconCircleCheck }
    : item.restorable
      ? { label: 'Mund të rikthehet', tone: 'info', icon: IconRestore }
      : {
          label: item.reason ?? 'Nuk mund të rikthehet',
          tone: 'neutral',
          icon: IconBan,
        };

const whenText = (item: ITrashItem) =>
  `${timeAgo(item.deletedAt)} · skadon më ${formatDate(item.expiresAt, 'd MMM')}`;

const canRestore = (item: ITrashItem) => item.restorable && !item.restoredAt;

// "Koshi" (/trash): what was deleted in the last 30 days — your own, or
// everyone's for a stock ADMIN (the server decides) — and "Rikthe" to put
// it back, with everything that was deleted along with it.
const TrashPage = () => {
  const { data: items = [], isLoading, isError } = useTrashItems();
  const restore = useRestoreTrashItem();
  const [search, setSearch] = useState('');

  const term = search.trim().toLowerCase();
  const shown = term
    ? items.filter((i) => i.label.toLowerCase().includes(term))
    : items;

  const restoreButton = (item: ITrashItem) =>
    canRestore(item) && (
      <Button
        size='xs'
        variant='default'
        leftSection={<IconArrowBackUp size={14} aria-hidden />}
        loading={restore.isPending && restore.variables === item.id}
        disabled={restore.isPending && restore.variables !== item.id}
        onClick={() => restore.mutate(item.id)}
        aria-label={`Rikthe: ${item.label}`}
      >
        Rikthe
      </Button>
    );

  const headers: TableHeader<ITrashItem>[] = [
    {
      key: 'label',
      label: 'Çka u fshi',
      render: (item) => (
        <ItemCell
          media={<IconTile icon={IconTrash} tone='neutral' size='sm' />}
          title={item.label}
          subtitle={item.detail}
        />
      ),
    },
    {
      key: 'deletedBy',
      label: 'Kush',
      className: 'hidden lg:table-cell',
      render: (item) => (
        <Box className='flex items-center gap-2'>
          <PersonAvatar person={item.deletedBy} size={24} />
          <Text className='truncate text-sm text-default'>
            {item.deletedBy?.fullName ?? '—'}
          </Text>
        </Box>
      ),
    },
    {
      key: 'deletedAt',
      label: 'Kur',
      className: 'whitespace-nowrap',
      render: (item) => (
        <Box>
          <Text className='text-sm text-default'>
            {timeAgo(item.deletedAt)}
          </Text>
          <Text className='text-xs text-secondary'>
            skadon më {formatDate(item.expiresAt, 'd MMM')}
          </Text>
        </Box>
      ),
    },
    {
      key: 'status',
      label: 'Gjendja',
      render: (item) => <StatusPill look={lookOf(item)} />,
    },
  ];

  /** Phones: one line, with "Rikthe" at hand. */
  const mobileRow = (item: ITrashItem) => (
    <Box className='flex items-center gap-3'>
      <Box className='min-w-0 flex-1'>
        <Text className='text-sm font-semibold text-default'>{item.label}</Text>
        <Text className='text-xs text-secondary'>
          {[item.deletedBy?.fullName, whenText(item)]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {!canRestore(item) && (
          <Box className='mt-1'>
            <StatusPill look={lookOf(item)} size='sm' />
          </Box>
        )}
      </Box>
      {restoreButton(item)}
    </Box>
  );

  return (
    <>
      {/* The page's band above the content. */}
      <Box className='-mx-4 -mt-4 mb-4 px-4 py-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:py-5'>
        <DpPageHeader
          title='Koshi'
          description='Çka është fshirë mund të rikthehet brenda 30 ditëve.'
        />
      </Box>

      <LoadState
        loading={isLoading}
        error={isError ? 'Koshi nuk u ngarkua. Provo përsëri.' : null}
        empty={
          items.length === 0 && (
            <EmptyState icon={IconTrash} compact>
              Koshi është bosh.
            </EmptyState>
          )
        }
      >
        <Box className='flex flex-col gap-3 sm:flex-row sm:items-center'>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder='Kërko çka u fshi…'
            label='Kërko në kosh'
            className='sm:w-80'
          />
          <Text aria-live='polite' className='text-[13px] text-secondary'>
            {pluralize(shown.length, 'fshirje', 'fshirje')}
          </Text>
        </Box>
        <DpTable
          headers={headers}
          data={shown}
          getRowKey={(i) => i.id}
          emptyText='Asgjë nuk përputhet me kërkimin.'
          rowActions={(item) => restoreButton(item)}
          mobileRow={mobileRow}
        />
      </LoadState>
    </>
  );
};

export default TrashPage;
