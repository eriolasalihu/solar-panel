import { Box, Text } from '@mantine/core';
import { Panel, SectionLabel, StatusPill } from '@/components/common';
import { reportLook } from '@/config';
import type { ICompanyReport } from '@/interfaces';
import { stockProductPath, stockTabPath } from '@/routes/paths';
import { formatDayLabel, pluralize } from '@/utils';
import ReportList, { ReportListItem } from './ReportList';

const STOCK_SHOWN = 5;

/**
 * "Stoku: çka duhet ditur" of the weekly report: what is missing or low,
 * what is on its way, damages waiting for a decision. In the company's
 * report and, alone, in the stock manager's (ReportStockWeek).
 */
const ReportStock = ({
  stock,
  shown = STOCK_SHOWN,
  title = 'Stoku: çka duhet ditur',
}: {
  stock: ICompanyReport['stock'];
  /** How many lines per list; the stock manager's report shows them all. */
  shown?: number;
  title?: string;
}) => {
  const stockNews =
    stock.attention.length + stock.incoming.length + stock.damagedWaiting;
  return (
    <Panel
      title={title}
      description='Vetëm ajo që prek punën: mungesat, malli që vjen dhe dëmtimet pa vendim.'
      compact
    >
      {stockNews === 0 ? (
        <Text className='text-sm text-secondary'>
          Depoja është në rregull këtë javë.
        </Text>
      ) : (
        <Box className='flex flex-col gap-4'>
          {stock.attention.length > 0 && (
            <Box>
              <SectionLabel>Mungon ose është pak</SectionLabel>
              <ReportList empty={null}>
                {stock.attention.slice(0, shown).map((p) => (
                  <ReportListItem
                    key={p.productId}
                    title={p.name}
                    meta={p.todo}
                    to={stockProductPath(p.productId)}
                    trailing={
                      <StatusPill
                        look={reportLook(p.status.label, p.status.tone)}
                        size='sm'
                      />
                    }
                  />
                ))}
              </ReportList>
            </Box>
          )}
          {stock.incoming.length > 0 && (
            <Box>
              <SectionLabel>Malli që vjen</SectionLabel>
              <ReportList empty={null}>
                {stock.incoming.slice(0, shown).map((s, i) => (
                  <ReportListItem
                    key={`${s.name}-${i}`}
                    title={s.name}
                    meta={s.lines}
                    to={stockTabPath('shipments')}
                    trailing={
                      <Text className='whitespace-nowrap text-sm text-secondary'>
                        pritet {formatDayLabel(s.expectedAt)}
                      </Text>
                    }
                  />
                ))}
              </ReportList>
            </Box>
          )}
          {stock.damagedWaiting > 0 && (
            <ReportList empty={null}>
              <ReportListItem
                title={`${pluralize(stock.damagedWaiting, 'dëmtim pret', 'dëmtime presin')} vendim`}
                meta='Hap «Malli i dëmtuar» te Stoku'
                to={stockTabPath('damaged')}
              />
            </ReportList>
          )}
        </Box>
      )}
    </Panel>
  );
};

export default ReportStock;
