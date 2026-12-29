import { Anchor, Box, Button, Group, Text } from '@mantine/core';
import { IconFileInvoice, IconFileText, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Card,
  cx,
  EmptyState,
  FilterPills,
  LoadState,
  StatusPill,
  TagPill,
} from '@/components/common';
import { getApiErrorMessage } from '@/utils';
import type { OfferListRow } from '../api/ofertat';
import { OfertatGate, OfertatShell, TD, TH, TR } from '../components';
import { STATUS_TONES } from '../components/offerText';
import { useOffers } from '../queries';
import { OFERTAT_PATHS, offerPath } from '../routes';
import { fmtDate } from '../shared/ofertat-format';

type Filter = 'all' | 'mine' | 'waiting' | 'client' | 'closed';

const CLOSED = ['E_PRANUAR', 'E_REFUZUAR', 'E_SKADUAR', 'E_ANULUAR'];
const MATCH: Record<Filter, (r: OfferListRow) => boolean> = {
  all: () => true,
  // My drafts and returned offers (decisions waiting for me: phase 3).
  mine: (r) =>
    r.mine &&
    ['DRAFT', 'GATI_PER_PDF', 'E_BLLOKUAR', 'E_KTHYER'].includes(r.status),
  waiting: (r) => r.status === 'PRET_MIRATIM',
  client: (r) => r.status === 'E_DERGUAR',
  closed: (r) => CLOSED.includes(r.status),
};
const FIRST = 25;

/** "Ofertat", the list (8.1). */
const OfertatListPage = () => (
  <OfertatGate>
    <ListBody />
  </OfertatGate>
);

const ListBody = () => {
  const offers = useOffers();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const [all, setAll] = useState(false);
  const data = offers.data;
  const rows = (data?.rows ?? []).filter(MATCH[filter]);
  const shown = all ? rows : rows.slice(0, FIRST);
  const seeCost = data?.can.seeCost ?? false;
  const canOpen = (r: OfferListRow) =>
    r.status === 'E_PRANUAR' || data?.can.prepare || seeCost;

  return (
    <OfertatShell title='Ofertat'>
      <LoadState
        loading={offers.isPending}
        error={offers.isError ? getApiErrorMessage(offers.error) : null}
        empty={
          data && data.rows.length === 0 ? (
            <EmptyState
              icon={IconFileInvoice}
              title='Asnjë ofertë ende.'
              action={
                data.can.prepare && (
                  <Button
                    component={Link}
                    to={OFERTAT_PATHS.NEW}
                    leftSection={<IconPlus size={16} />}
                  >
                    Ofertë e re
                  </Button>
                )
              }
            >
              Oferta e parë hapet nga një projekt, nga një ofertë e ngjashme ose
              nga zero.
            </EmptyState>
          ) : null
        }
      >
        {data && (
          <Box>
            {seeCost && (
              <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
                {(
                  [
                    ['inWork', 'Në punë'],
                    ['waiting', 'Presin miratim'],
                    ['ready', 'Gati për dërgim'],
                    ['atClient', 'Te klienti'],
                  ] as const
                ).map(([key, label]) => (
                  <Card key={key} padding='sm'>
                    <Text className='text-caption font-semibold text-secondary'>
                      {label}
                    </Text>
                    <Text className='text-title font-extrabold tabular-nums'>
                      {data.cards[key].valueText}
                    </Text>
                    <Text className='text-caption text-secondary'>
                      {data.cards[key].note}
                    </Text>
                  </Card>
                ))}
              </Box>
            )}

            <Group gap='xs' mt='md'>
              {data.strip.map((s) => (
                <TagPill
                  key={s.status}
                  label={`${s.count} ${s.label}`}
                  tone={STATUS_TONES[s.status]}
                />
              ))}
            </Group>

            {/* The filters, and «Ofertë e re» at the end of their row (on
                a phone under them, the full width). */}
            <Box
              mt='md'
              // The button stays at the right end of the row; when the pills
              // don't fit they scroll sideways. A phone puts it under them.
              className='flex items-center gap-3 max-sm:flex-col max-sm:items-stretch'
            >
              <Box className='min-w-0 max-w-full sm:flex-1 sm:overflow-hidden'>
                <FilterPills<Filter>
                  value={filter}
                  onChange={setFilter}
                  options={[
                    {
                      value: 'all',
                      label: 'Të gjitha',
                      count: data.rows.length,
                    },
                    {
                      value: 'mine',
                      label: 'Presin veprimin tim',
                      count: data.rows.filter(MATCH.mine).length,
                    },
                    {
                      value: 'waiting',
                      label: 'Presin miratim',
                      count: data.rows.filter(MATCH.waiting).length,
                    },
                    {
                      value: 'client',
                      label: 'Te klienti',
                      count: data.rows.filter(MATCH.client).length,
                    },
                    {
                      value: 'closed',
                      label: 'Të mbyllura',
                      count: data.rows.filter(MATCH.closed).length,
                    },
                  ]}
                />
              </Box>
              {data.can.prepare && (
                <Button
                  component={Link}
                  to={OFERTAT_PATHS.NEW}
                  leftSection={<IconPlus size={16} />}
                  className='shrink-0 max-sm:w-full'
                >
                  Ofertë e re
                </Button>
              )}
            </Box>

            <Card mt='md'>
              <Text className='text-title font-bold'>Ofertat</Text>
              <Text className='mb-3 text-sub text-secondary'>
                Roja kontrollon çdo ofertë para se të dalë. Kolona Roja tregon
                rezultatin e kontrollit të fundit.
              </Text>
              <Box className='-mx-1 overflow-x-auto'>
                <table
                  className='w-full border-collapse'
                  style={{ minWidth: seeCost ? 900 : 700 }}
                >
                  <thead>
                    <tr className='border-b border-line'>
                      <th className={TH}>Oferta</th>
                      <th className={TH}>Projekti</th>
                      {seeCost && <th className={TH}>Vlera pa TVSH</th>}
                      {seeCost && <th className={TH}>Marzha</th>}
                      <th className={TH}>Roja</th>
                      <th className={TH}>Statusi</th>
                      <th className={TH}>Vlen deri</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr
                        key={r.id}
                        className={cx(TR, canOpen(r) && 'cursor-pointer')}
                        onClick={() =>
                          canOpen(r) && void navigate(offerPath(r.id))
                        }
                      >
                        <td className={TD}>
                          {canOpen(r) ? (
                            <Anchor
                              component={Link}
                              to={offerPath(r.id)}
                              className='text-sub font-bold'
                              onClick={(e) => e.stopPropagation()}
                            >
                              {r.number}
                            </Anchor>
                          ) : (
                            <Text className='text-sub font-bold'>
                              {r.number}
                            </Text>
                          )}
                          <Text className='text-caption text-secondary'>
                            v{r.versionNo}
                            {r.date ? ` · ${fmtDate(r.date, false)}` : ''}
                          </Text>
                        </td>
                        <td className={TD}>
                          <Text className='text-sub font-semibold'>
                            {r.siteName || r.clientName || 'Pa emër ende'}
                          </Text>
                          <Text className='text-caption text-secondary'>
                            {r.typeLabel} · {r.kwpText}
                          </Text>
                        </td>
                        {seeCost && (
                          <td className={cx(TD, 'tabular-nums')}>
                            <Text className='text-sub font-semibold'>
                              {r.priceText}
                            </Text>
                            <Text className='text-caption text-secondary'>
                              {r.perWpText}
                            </Text>
                          </td>
                        )}
                        {seeCost && (
                          <td className={cx(TD, 'tabular-nums')}>
                            {r.marginText ?? '—'}
                          </td>
                        )}
                        <td className={TD}>
                          <Text
                            className={cx(
                              'text-sub',
                              r.route === 'bllokuar'
                                ? 'text-danger-fg'
                                : r.route === 'shkalla_0'
                                  ? 'text-success-fg'
                                  : 'text-warning-fg',
                            )}
                          >
                            {r.roja}
                          </Text>
                        </td>
                        <td className={TD}>
                          <StatusPill
                            look={{
                              label: r.statusLabel,
                              tone: STATUS_TONES[r.status],
                              icon: IconFileText,
                            }}
                            size='sm'
                          />
                          {r.contextLine && (
                            <Text className='mt-0.5 text-caption text-secondary'>
                              {r.contextLine}
                            </Text>
                          )}
                        </td>
                        <td className={TD}>
                          {r.validUntil ? fmtDate(r.validUntil, false) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Box>
              <Group justify='space-between' mt='sm'>
                <Text className='text-caption text-secondary'>
                  {shown.length} nga {data.yearTotal} oferta të vitit{' '}
                  {data.year} · më të rejat sipër
                </Text>
                {!all && rows.length > FIRST && (
                  <Anchor
                    component='button'
                    type='button'
                    className='text-sub font-semibold'
                    onClick={() => setAll(true)}
                  >
                    Shfaq të gjitha
                  </Anchor>
                )}
              </Group>
            </Card>
          </Box>
        )}
      </LoadState>
    </OfertatShell>
  );
};

export default OfertatListPage;
