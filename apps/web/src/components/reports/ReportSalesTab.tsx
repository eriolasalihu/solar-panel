import { Box } from '@mantine/core';
import {
  IconFileText,
  IconPercentage,
  IconSignature,
  IconUserPlus,
} from '@tabler/icons-react';
import { Panel, StatCard, StatusPill } from '@/components/common';
import { reportLook } from '@/config';
import type { ICompanyReport } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import { formatEuro, formatKw, pluralize } from '@/utils';
import CountBars from './CountBars';
import FunnelBars from './FunnelBars';
import ReportList, { ReportListItem } from './ReportList';

/** "+3 nga java e kaluar", "−2 …", "njësoj si java e kaluar". */
const leadsNote = (now: number, before: number) => {
  const diff = now - before;
  if (diff === 0) return 'njësoj si java e kaluar';
  return `${diff > 0 ? '+' : '−'}${Math.abs(diff)} nga java e kaluar`;
};

/** "Shitja": new requests, offers, contracts, where requests come from, and who still waits for an answer. */
const ReportSalesTab = ({ report }: { report: ICompanyReport }) => {
  const { sales } = report;
  const { conversion, conversionAverage } = sales;
  // Below its own 4-week average is worth a look; no requests says nothing.
  const conversionBelow =
    conversion !== null &&
    conversionAverage !== null &&
    conversion < conversionAverage;

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          layout='tile'
          icon={IconUserPlus}
          label='Kërkesa të reja'
          value={sales.newLeads}
          note={leadsNote(sales.newLeads, sales.newLeadsPrevious)}
          tone={sales.newLeads < sales.newLeadsPrevious ? 'warning' : 'primary'}
        />
        <StatCard
          layout='tile'
          icon={IconFileText}
          label='Oferta të dërguara'
          value={sales.offers.count}
          note={`gjithsej ${formatEuro(sales.offers.valueEur)}`}
          tone='info'
        />
        <StatCard
          layout='tile'
          icon={IconSignature}
          label='Kontrata të nënshkruara'
          value={sales.contracts.count}
          note={`${formatEuro(sales.contracts.valueEur)} · ${formatKw(sales.contracts.capacityKw)}`}
          tone={sales.contracts.count > 0 ? 'success' : 'neutral'}
        />
        <StatCard
          layout='tile'
          icon={IconPercentage}
          label='Nga kërkesa te kontrata'
          value={conversion === null ? '—' : `${Math.round(conversion)}%`}
          note={
            conversionAverage === null
              ? 'pa mesatare të 4 javëve'
              : `mesatarja e 4 javëve: ${Math.round(conversionAverage)}%`
          }
          tone={conversionBelow ? 'warning' : 'neutral'}
          highlight={conversionBelow}
        />
      </Box>

      <Box className='grid gap-4 lg:grid-cols-2'>
        <Panel title='Rruga e klientit' compact>
          <FunnelBars sales={sales} />
        </Panel>
        <Panel
          title='Nga vijnë kërkesat'
          description='Kërkesat e reja të kësaj jave, sipas burimit.'
          compact
        >
          <CountBars
            items={sales.leadSources.map((s) => ({
              key: s.source,
              label: s.label,
              count: s.count,
            }))}
            tone='info'
            empty='Asnjë kërkesë e re këtë javë.'
          />
        </Panel>
      </Box>

      <Panel
        title='Kërkesa pa përgjigje'
        description='Klientë që presin më shumë se 2 ditë për një telefonatë.'
        compact
      >
        <ReportList
          empty={
            sales.unanswered.length
              ? null
              : 'Çdo kërkesë ka marrë përgjigje. Mirë!'
          }
        >
          {sales.unanswered.map((lead) => (
            <ReportListItem
              key={lead.id}
              title={lead.name}
              to={ROUTE_PATHS.LEADS}
              trailing={
                <StatusPill
                  look={reportLook(
                    `${pluralize(lead.days, 'ditë', 'ditë')} pa përgjigje`,
                    'warn',
                  )}
                  size='sm'
                />
              }
            />
          ))}
        </ReportList>
      </Panel>
    </Box>
  );
};

export default ReportSalesTab;
