import { Box, Tabs } from '@mantine/core';
import {
  IconFileInvoice,
  IconReceipt2,
  IconUsers,
  IconWallet,
  type Icon,
} from '@tabler/icons-react';
import type { ComponentType } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DpPageHeader, PageLoader } from '@/components/common';
import { ClientInvoicesTab, CostsTab, SalariesTab } from '@/components/finance';
import { FINANCE_TABS, type FinanceTab } from '@/config';
import { FinanceCostKind } from '@/interfaces';
import { useFinanceStatus } from '@/features/finance/queries';
import FinanceV2Page from '@/features/finance/pages/FinanceV2Page';

const TAB_ICONS: Record<FinanceTab, Icon> = {
  klientet: IconFileInvoice,
  faturat: IconReceipt2,
  shpenzimet: IconWallet,
  rrogat: IconUsers,
};

const TAB_CONTENT: Record<FinanceTab, ComponentType> = {
  klientet: ClientInvoicesTab,
  faturat: () => <CostsTab kind={FinanceCostKind.BILL} />,
  shpenzimet: () => <CostsTab kind={FinanceCostKind.EXPENSE} />,
  rrogat: SalariesTab,
};

const isTab = (value: string | null): value is FinanceTab =>
  FINANCE_TABS.some((t) => t.value === value);

/**
 * "Financa": the company's money in one place, for Financa and the admins
 * (RequireFinance). Four tabs: the invoices sent to clients, the bills
 * received, the expenses and the salaries. The open tab is in the address
 * (?tab=), so a link lands on it.
 */
const LiveFinancePage = () => {
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab: FinanceTab = isTab(asked) ? asked : 'klientet';

  return (
    <Tabs
      value={tab}
      onChange={(value) =>
        value && setParams({ tab: value }, { replace: true })
      }
      // Only the open tab mounts, so only it fetches.
      keepMounted={false}
      classNames={{
        list: 'max-sm:w-full',
        tab: 'max-sm:flex-1 max-sm:px-2',
        tabSection: 'max-sm:data-[position=left]:hidden',
      }}
    >
      <DpPageHeader title='Financa' />
      <Box className='mb-5 mt-4'>
        <Tabs.List>
          {FINANCE_TABS.map(({ value, label }) => {
            const TabIcon = TAB_ICONS[value];
            return (
              <Tabs.Tab
                key={value}
                value={value}
                leftSection={<TabIcon size={18} aria-hidden />}
              >
                {label}
              </Tabs.Tab>
            );
          })}
        </Tabs.List>
      </Box>
      {FINANCE_TABS.map(({ value }) => {
        const Content = TAB_CONTENT[value];
        return (
          <Tabs.Panel key={value} value={value} className='tab-fade-in'>
            <Content />
          </Tabs.Panel>
        );
      })}
    </Tabs>
  );
};

/**
 * The server says which Financa this is: FINANCA_V2 on → the new page
 * (docs/financa); off, or an API without /finance/v2 → the live one.
 */
const FinancePage = () => {
  const { data, isLoading } = useFinanceStatus();
  if (isLoading) return <PageLoader />;
  return data?.enabled ? <FinanceV2Page /> : <LiveFinancePage />;
};

export default FinancePage;
