import { Anchor, Box, Button, Text } from '@mantine/core';
import {
  IconCash,
  IconHourglassHigh,
  IconPaperclip,
  IconPlus,
  IconReceipt2,
} from '@tabler/icons-react';
import { format } from 'date-fns';
import { useMemo, useState } from 'react';
import {
  useDeleteFinanceCost,
  useFinanceCosts,
  useUpdateFinanceCost,
} from '@/api/queries';
import {
  ConfirmModal,
  DpTable,
  FilterPills,
  SearchInput,
  StatCard,
  TagPill,
} from '@/components/common';
import { CostFormModal } from '@/components/finance';
import { FINANCE_COST_CATEGORY_LABELS, FINANCE_COST_TEXT } from '@/config';
import {
  FinanceCostKind,
  type IFinanceCost,
  type TableHeader,
} from '@/interfaces';
import { apiFileUrl, formatDate, formatEur, pluralize } from '@/utils';

type PaidFilter = 'ALL' | 'UNPAID' | 'PAID';

const day = (iso: string) => formatDate(iso, 'd MMM yyyy');

/** Unpaid and past its due date. */
const isLate = (cost: IFinanceCost, today: string) =>
  cost.paidAt === null && cost.dueDate !== null && cost.dueDate < today;

const paper = (cost: IFinanceCost) =>
  cost.file ? (
    <Anchor
      inherit
      href={apiFileUrl(cost.file.url)}
      target='_blank'
      rel='noreferrer'
      className='inline-flex items-center gap-1 font-semibold text-primary-fg'
      onClick={(e) => e.stopPropagation()}
    >
      <IconPaperclip size={14} aria-hidden />
      Hap
    </Anchor>
  ) : (
    <Text inherit className='text-tertiary'>
      –
    </Text>
  );

const headersOf = (kind: FinanceCostKind, today: string) => {
  const bill = kind === FinanceCostKind.BILL;
  const headers: TableHeader<IFinanceCost>[] = [
    { key: 'date', label: 'Data', render: (c) => day(c.date) },
    {
      key: 'party',
      label: bill ? 'Furnitori' : 'Kujt iu pagua',
      render: (c) => (
        <Box>
          <Text inherit className='font-semibold text-default'>
            {c.party ?? '–'}
          </Text>
          {(c.documentNumber || c.description) && (
            <Text className='text-caption text-secondary'>
              {[c.documentNumber && `Nr. ${c.documentNumber}`, c.description]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          )}
        </Box>
      ),
    },
    {
      key: 'category',
      label: 'Kategoria',
      render: (c) => (
        <Box>
          <Text inherit>{FINANCE_COST_CATEGORY_LABELS[c.category]}</Text>
          {c.project && (
            <Text className='text-caption text-secondary'>
              {c.project.title}
            </Text>
          )}
        </Box>
      ),
    },
    {
      key: 'amountEur',
      label: 'Shuma',
      className: 'text-right',
      render: (c) => (
        <Text inherit className='font-bold tabular-nums text-default'>
          {formatEur(c.amountEur)}
        </Text>
      ),
    },
  ];
  if (bill) {
    headers.push({
      key: 'paidAt',
      label: 'Gjendja',
      render: (c) =>
        c.paidAt ? (
          <TagPill tone='success' label={`E paguar ${day(c.paidAt)}`} />
        ) : isLate(c, today) ? (
          <TagPill
            tone='danger'
            label={`Me vonesë · afati ${day(c.dueDate as string)}`}
          />
        ) : (
          <TagPill
            tone='warning'
            label={
              c.dueDate ? `Pa paguar · afati ${day(c.dueDate)}` : 'Pa paguar'
            }
          />
        ),
    });
  }
  headers.push({ key: 'file', label: 'Dokumenti', render: paper });
  return headers;
};

/**
 * The bills ACE received, or its expenses (one tab each, the same list):
 * the totals, what waits to be paid, then every record with its paper.
 */
const CostsTab = ({ kind }: { kind: FinanceCostKind }) => {
  const bill = kind === FinanceCostKind.BILL;
  const text = FINANCE_COST_TEXT[kind];
  const { data, isLoading, isError } = useFinanceCosts(kind);
  const update = useUpdateFinanceCost();
  const remove = useDeleteFinanceCost();
  const today = format(new Date(), 'yyyy-MM-dd');

  const [filter, setFilter] = useState<PaidFilter>('ALL');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<{ opened: boolean; cost?: IFinanceCost }>({
    opened: false,
  });
  const [deleting, setDeleting] = useState<IFinanceCost>();

  const items = useMemo(() => data?.items ?? [], [data]);
  const results = useMemo(() => {
    const words = search.trim().toLowerCase();
    return items.filter(
      (c) =>
        (filter === 'ALL' || (filter === 'PAID') === (c.paidAt !== null)) &&
        (!words ||
          [c.party, c.documentNumber, c.description, c.project?.title]
            .filter(Boolean)
            .some((field) => (field as string).toLowerCase().includes(words))),
    );
  }, [items, filter, search]);
  const headers = useMemo(() => headersOf(kind, today), [kind, today]);
  const late = items.filter((c) => isLate(c, today));
  const money = (v: number | undefined) =>
    v === undefined ? '–' : formatEur(v);

  return (
    <>
      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconReceipt2}
          label={bill ? 'Fatura të marra' : 'Shpenzime'}
          value={money(data?.totals.totalEur)}
          note={
            data
              ? pluralize(data.totals.count, 'regjistrim', 'regjistrime')
              : '–'
          }
        />
        {bill && (
          <>
            <StatCard
              layout='tile'
              tone='warning'
              icon={IconHourglassHigh}
              label='Për t’u paguar'
              value={money(data?.totals.unpaidEur)}
              note={
                data
                  ? pluralize(data.totals.unpaidCount, 'faturë', 'fatura')
                  : '–'
              }
            />
            <StatCard
              layout='tile'
              tone={late.length > 0 ? 'danger' : 'success'}
              icon={IconCash}
              label='Me vonesë'
              value={money(
                data
                  ? late.reduce((total, c) => total + c.amountEur, 0)
                  : undefined,
              )}
              note={
                late.length > 0
                  ? pluralize(late.length, 'faturë', 'fatura')
                  : 'Asnjë'
              }
            />
          </>
        )}
      </Box>

      <Box className='mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
        {bill ? (
          <FilterPills
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ALL', label: 'Të gjitha', count: items.length },
              {
                value: 'UNPAID',
                label: 'Pa paguar',
                count: items.filter((c) => c.paidAt === null).length,
              },
              {
                value: 'PAID',
                label: 'Të paguara',
                count: items.filter((c) => c.paidAt !== null).length,
              },
            ]}
          />
        ) : (
          <span />
        )}
        <Box className='flex items-center gap-3'>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={text.search}
            label={text.search}
            className='w-full lg:w-[300px]'
          />
          <Button
            className='shrink-0'
            leftSection={<IconPlus size={18} />}
            onClick={() => setForm({ opened: true })}
          >
            {text.add}
          </Button>
        </Box>
      </Box>

      <DpTable
        headers={headers}
        data={results}
        getRowKey={(c) => c.id}
        loading={isLoading}
        minWidth={860}
        emptyText={
          isError
            ? 'Të dhënat nuk u ngarkuan. Kontrolloni internetin dhe rifreskoni faqen.'
            : items.length === 0
              ? text.empty
              : 'Asgjë nuk përputhet me kërkimin'
        }
        onEdit={(cost) => setForm({ opened: true, cost })}
        onDelete={setDeleting}
        rowActions={(c) =>
          bill && c.paidAt === null ? (
            <Button
              size='compact-xs'
              variant='light'
              loading={update.isPending && update.variables?.id === c.id}
              onClick={() =>
                update.mutate({ id: c.id, payload: { paidAt: today } })
              }
            >
              Shëno të paguar
            </Button>
          ) : null
        }
      />

      <CostFormModal
        opened={form.opened}
        kind={kind}
        cost={form.cost}
        onClose={() => setForm({ opened: false })}
      />
      <ConfirmModal
        opened={Boolean(deleting)}
        title={text.deleteTitle}
        submitLabel='Fshi'
        message={`Të fshihet ${deleting?.party ?? 'ky regjistrim'} (${deleting ? formatEur(deleting.amountEur) : ''})? Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        loading={remove.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSettled: () => setDeleting(undefined),
          })
        }
      />
    </>
  );
};

export default CostsTab;
