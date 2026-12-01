import { Anchor, Box, Button, FileButton, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCoins,
  IconFileUpload,
  IconPlus,
  IconReceipt2,
  IconWallet,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Card,
  DpTable,
  FilterPills,
  StatCard,
  TagPill,
} from '@/components/common';
import type { Tone } from '@/config';
import type { TableHeader } from '@/interfaces';
import type { Bill } from '../api/moneyOut';
import {
  BILL_STATUS,
  BILL_STRIP,
  formatBp,
  formatCents,
  formatFinanceDate,
  lookOf,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import { useBills, useBillsSummary } from '../queries/moneyOut';
import NewBillModal from './NewBillModal';
import { billPath, supplierPath } from './text';
import { BillPill, ListToolbar, Money, TagChip, TwoLines } from './ui';

type Filter =
  'ALL' | 'kontestuar' | 'pritet_note' | 'PROJECT' | 'STOCK' | 'COMPANY';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'Të gjitha' },
  { value: 'kontestuar', label: 'Kontestuar' },
  { value: 'pritet_note', label: 'Pritet notë kreditore' },
  { value: 'PROJECT', label: 'Projekt' },
  { value: 'STOCK', label: 'Stoku' },
  { value: 'COMPANY', label: 'Kompania' },
];

const inFilter = (b: Bill, f: Filter) =>
  f === 'ALL'
    ? true
    : f === 'kontestuar' || f === 'pritet_note'
      ? b.status === f
      : b.tag === f && b.status !== 'e_anuluar';

const signedBp = (bp: number) => `${bp > 0 ? '+' : ''}${formatBp(bp)}`;

/** "Përputhja" as pills (page 10): "Pa porosi", "3 nga 3 përputhen",
 * "Çmimi +4.8%". */
const matchPills = (b: Bill): { label: string; tone: Tone }[] => {
  const m = b.match;
  if (m.compared.length === 0) {
    return [
      {
        label: b.legacy ? 'Nga regjistri i vjetër' : 'Pa porosi',
        tone: 'neutral',
      },
    ];
  }
  const pills: { label: string; tone: Tone }[] = [];
  const over = m.over ?? [];
  const price = over.filter((o) => o.measure === 'unit_price');
  const qty = over.filter((o) => o.measure === 'qty');
  if (m.lines != null && m.okLines != null && m.okLines > 0) {
    pills.push({
      label: `${m.okLines} nga ${m.lines} përputhen`,
      tone: m.okLines === m.lines ? 'success' : 'warning',
    });
  }
  if (price.length) {
    const worst = price.reduce<number | null>(
      (a, o) =>
        o.differenceBp == null
          ? a
          : a == null || Math.abs(o.differenceBp) > Math.abs(a)
            ? o.differenceBp
            : a,
      null,
    );
    pills.push({
      label: worst == null ? 'Çmimi nuk përputhet' : `Çmimi ${signedBp(worst)}`,
      tone: 'danger',
    });
  }
  if (qty.length) pills.push({ label: 'Sasia nuk përputhet', tone: 'danger' });
  if (m.result === 'over' && !price.length && !qty.length) {
    pills.push({
      label: `Diferencë ${formatCents(m.differenceCents)}`,
      tone: 'danger',
    });
  }
  if (pills.length === 0) pills.push({ label: 'Përputhet', tone: 'success' });
  return pills;
};

/** The line under the supplier: the description, or the first line
 * ("Kabllo DC 6 mm² · 42,000 m"). */
const descriptionOf = (b: Bill) => {
  if (b.description) return b.description;
  const l = b.firstLine;
  if (!l) return null;
  const more = (b.lineCount ?? 1) > 1 ? ` · +${(b.lineCount ?? 1) - 1}` : '';
  return `${l.description} · ${l.qty.toLocaleString('en-US')}${l.unit ? ` ${l.unit}` : ''}${more}`;
};

/** A short sub-text per step of the strip (page 10). */
const STRIP_SUB: Record<string, string> = {
  e_re: 'Asistenti e lexoi',
  ne_kontroll: 'Krahasohet me porosinë',
  ne_rregull: 'Shkon te borxhi',
  kontestuar: 'E bllokuar për pagesë',
  pritet_note: 'Furnitori dërgon notën',
};

/** Faturat e marra (8.4, page 10). */
const BillsTab = () => {
  const can = useFinanceCan();
  const { data: summary } = useBillsSummary();
  const { data: bills = [], isLoading, isError } = useBills();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<{ file: File | null } | null>(null);

  const results = useMemo(() => {
    const term = search.trim().toLowerCase();
    return bills.filter(
      (b) =>
        inFilter(b, filter) &&
        (!term ||
          [
            b.supplierNo,
            b.supplier?.name ?? b.legacyParty ?? '',
            b.project?.title ?? '',
            b.category?.name ?? '',
            b.description ?? '',
          ].some((s) => s.toLowerCase().includes(term))),
    );
  }, [bills, filter, search]);

  const headers: TableHeader<Bill>[] = [
    {
      key: 'no',
      label: 'Nr. dhe data',
      render: (b) => (
        <Box>
          <Anchor
            component={Link}
            to={billPath(b.id)}
            className='text-sub font-bold'
          >
            {b.supplierNo}
          </Anchor>
          <Text className='whitespace-nowrap text-caption text-secondary'>
            {formatFinanceDate(b.issuedOn, false)}
          </Text>
        </Box>
      ),
    },
    {
      key: 'supplier',
      label: 'Furnitori',
      render: (b) => {
        const desc = descriptionOf(b);
        return b.supplier ? (
          <Box className='min-w-0'>
            <Anchor
              component={Link}
              to={supplierPath(b.supplier.id)}
              className='text-sub font-semibold'
            >
              {b.supplier.name}
            </Anchor>
            {desc && (
              <Text className='line-clamp-1 text-caption text-secondary'>
                {desc}
              </Text>
            )}
          </Box>
        ) : (
          <TwoLines
            title={b.legacyParty ?? '—'}
            sub={desc ?? 'pa lidhje me regjistrin'}
          />
        );
      },
    },
    {
      key: 'where',
      label: 'Ku shkon',
      render: (b) => (
        <Box className='flex flex-col items-start gap-0.5'>
          <TagChip tag={b.tag} />
          <Text className='text-caption text-secondary'>
            {b.tag === 'PROJECT'
              ? b.project?.title
              : b.tag === 'STOCK'
                ? b.shipment?.name
                : b.category?.name}
          </Text>
        </Box>
      ),
    },
    {
      key: 'match',
      label: 'Përputhja',
      render: (b) => (
        <Box className='flex flex-wrap gap-1'>
          {matchPills(b).map((p) => (
            <TagPill key={p.label} label={p.label} tone={p.tone} />
          ))}
        </Box>
      ),
    },
    {
      key: 'gross',
      label: 'Shuma',
      className: 'text-right',
      render: (b) => (
        <Box className='text-right'>
          <Money
            cents={b.grossCents}
            strong
            className={b.status === 'e_anuluar' ? 'line-through' : ''}
          />
          <Text className='text-caption tabular-nums text-secondary'>
            TVSH {formatCents(b.vatCents)}
          </Text>
        </Box>
      ),
    },
    {
      key: 'status',
      label: 'Statusi',
      render: (b) => <BillPill status={b.status} />,
    },
  ];

  return (
    <>
      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconReceipt2}
          label='Fatura të marra'
          value={summary ? formatCents(summary.billsCents) : '–'}
          note={
            summary
              ? `Viti ${summary.year} · ${summary.billsCount} fatura`
              : '–'
          }
        />
        <StatCard
          layout='tile'
          tone='warning'
          icon={IconCoins}
          label='Borxhi ndaj furnitorëve'
          value={summary ? formatCents(summary.debtCents) : '–'}
          note={summary ? `${summary.debtSuppliers} furnitorë` : '–'}
        />
        <StatCard
          layout='tile'
          tone='danger'
          icon={IconAlertTriangle}
          label='Të kontestuara'
          value={summary ? formatCents(summary.contestedCents) : '–'}
          note={
            summary
              ? summary.contestedCount
                ? `${summary.contestedCount} fatura · nuk paguhen`
                : 'Asnjë'
              : '–'
          }
        />
        <StatCard
          layout='tile'
          tone='info'
          icon={IconWallet}
          label='Avans i dhënë'
          value={summary ? formatCents(summary.advanceCents) : '–'}
          note={
            summary
              ? summary.advanceSuppliers
                ? `${summary.advanceSuppliers} furnitorë`
                : 'Asnjë'
              : '–'
          }
        />
      </Box>

      {summary && (
        <Card className='mt-5' padding='md'>
          <Box
            className='grid grid-cols-2 gap-2 sm:grid-cols-5'
            aria-label='Rruga e faturës'
          >
            {BILL_STRIP.map((key, i) => {
              const l = lookOf(BILL_STATUS, key);
              const n = summary.strip[key] ?? 0;
              const active =
                n > 0 && (key === 'kontestuar' || key === 'pritet_note');
              return (
                <Box
                  key={key}
                  className={`rounded-tile px-3 py-2 ring-1 ${
                    active ? 'bg-surface-muted ring-line-strong' : 'ring-line'
                  }`}
                >
                  <Text className='text-caption font-semibold text-default'>
                    {i + 1}. {l.label}
                  </Text>
                  <Text className='text-lead font-extrabold tabular-nums text-default'>
                    {n}
                  </Text>
                  <Text className='text-caption text-secondary'>
                    {STRIP_SUB[key]}
                  </Text>
                </Box>
              );
            })}
          </Box>
        </Card>
      )}

      {can.writeBills && (
        <Box className='mt-5 flex flex-wrap items-center gap-3 rounded-tile border border-dashed border-line-strong p-4'>
          <IconFileUpload size={22} aria-hidden className='text-secondary' />
          <Text className='min-w-0 flex-1 text-sub text-default'>
            Hidh këtu faturën e furnitorit (PDF ose foto). Asistenti e lexon; ti
            e konfirmon dhe zgjedh ku shkon.
          </Text>
          <FileButton
            onChange={(f) => f && setModal({ file: f })}
            accept='application/pdf,image/*'
          >
            {(props) => (
              <Button {...props} leftSection={<IconPlus size={16} />}>
                Faturë e marrë
              </Button>
            )}
          </FileButton>
        </Box>
      )}

      <ListToolbar
        filters={
          <FilterPills
            value={filter}
            onChange={(v) => setFilter(v)}
            options={FILTERS.map((f) => ({
              value: f.value,
              label: f.label,
              count: bills.filter((b) => inFilter(b, f.value)).length,
            }))}
          />
        }
        search={search}
        onSearch={setSearch}
        searchLabel='Kërko numrin, furnitorin, projektin'
        action={
          can.writeBills && (
            <Button
              variant='default'
              leftSection={<IconPlus size={18} />}
              onClick={() => setModal({ file: null })}
            >
              Pa PDF
            </Button>
          )
        }
      />

      <DpTable
        headers={headers}
        data={results}
        getRowKey={(b) => b.id}
        loading={isLoading}
        minWidth={1000}
        emptyText={
          isError
            ? 'Faturat nuk u ngarkuan. Kontrolloni internetin dhe rifreskoni faqen.'
            : bills.length === 0
              ? 'Asnjë faturë e marrë ende. Ngarko të parën.'
              : 'Asnjë faturë nuk përputhet me filtrin'
        }
      />
      <Text className='mt-3 text-caption text-secondary'>
        Pagesat bëhen sipas furnitorit. Sa i kemi borxh secilit shihet te
        Furnitorët.
      </Text>

      <NewBillModal
        opened={modal != null}
        initialFile={modal?.file ?? null}
        onClose={() => setModal(null)}
      />
    </>
  );
};

export default BillsTab;
