import { Box } from '@mantine/core';
import type { ComponentType, ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DpPageHeader } from '@/components/common';
import { CostsTab, SalariesTab } from '@/components/finance';
import { FinanceCostKind } from '@/interfaces';
import BankTab from '../components/BankTab';
import { FinanceCarrierBills } from '@/features/transporti/components';
import BillsTab from '../components/BillsTab';
import ClientInvoicesV2Tab from '../components/ClientInvoicesV2Tab';
import ContractsTab from '../components/ContractsTab';
import DocumentsTab from '../components/DocumentsTab';
import PasqyraTab from '../components/PasqyraTab';
import SuppliersTab from '../components/SuppliersTab';
import TaxTab from '../components/TaxTab';
import { FINANCE_SECTIONS } from '../nav';

/** The screen of each section (names and groups live in ../nav). */
const CONTENT: Record<string, ComponentType> = {
  pasqyra: PasqyraTab,
  klientet: ClientInvoicesV2Tab,
  faturat: () => (
    <>
      <BillsTab />
      <FinanceCarrierBills />
    </>
  ),
  pagesat: BankTab,
  // Shpenzimet and Rrogat are the live tabs, unchanged.
  shpenzimet: () => <CostsTab kind={FinanceCostKind.EXPENSE} />,
  rrogat: SalariesTab,
  kontratat: ContractsTab,
  furnitoret: SuppliersTab,
  tvsh: TaxTab,
  dokumentet: DocumentsTab,
};

/**
 * Financa's frame. The sections are listed in the app sidebar, under
 * "Financa" (AppSidebar); on a phone, under «Financa» in the bottom bar
 * (MobileFinanceTab), so the page itself carries no row of section buttons.
 */
export const FinanceShell = ({ children }: { children: ReactNode }) => (
  <Box>{children}</Box>
);

/** "FINANCA / FATURAT E MARRA": the small line above a Financa title. */
export const FinanceCrumb = ({ trail }: { trail: string[] }) => (
  <span className='text-caption font-bold uppercase tracking-wide text-secondary'>
    {['Financa', ...trail].join(' / ')}
  </span>
);

/**
 * Financa: the ten sections of the spec. The open section is in the
 * address (?tab=), so old links still land.
 */
const FinanceV2Page = () => {
  const [params] = useSearchParams();
  const asked = params.get('tab');
  const current =
    FINANCE_SECTIONS.find((t) => t.value === asked) ?? FINANCE_SECTIONS[0]!;
  const Content = CONTENT[current.value]!;

  return (
    <FinanceShell>
      <DpPageHeader
        title={current.label}
        eyebrow={<FinanceCrumb trail={[current.label]} />}
        className='mb-5'
      />
      <Box key={current.value} className='tab-fade-in'>
        <Content />
      </Box>
    </FinanceShell>
  );
};

export default FinanceV2Page;
