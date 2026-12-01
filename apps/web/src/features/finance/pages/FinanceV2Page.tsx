import { Box, Button } from '@mantine/core';
import { useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DpPageHeader } from '@/components/common';
import { CostsTab, SalariesTab } from '@/components/finance';
import { FinanceCostKind } from '@/interfaces';
import BankTab from '../components/BankTab';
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
  faturat: BillsTab,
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
 * Financa's frame. From the `sm` breakpoint the sections are listed in the
 * app sidebar, under "Financa" (AppSidebar); on a phone, where there is no
 * sidebar, they are one scrolling row of buttons above the page.
 */
export const FinanceShell = ({
  current,
  onOpen,
  children,
}: {
  current: string;
  onOpen: (value: string) => void;
  children: ReactNode;
}) => {
  const row = useRef<HTMLDivElement>(null);
  // Keep the open section's button in view in the phone's row.
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('[aria-current=page]');
    if (el && row.current) {
      row.current.scrollLeft =
        el.offsetLeft - (row.current.clientWidth - el.offsetWidth) / 2;
    }
  }, [current]);
  return (
    <Box>
      <Box
        ref={row}
        component='nav'
        aria-label='Financa'
        className='-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:hidden'
      >
        {FINANCE_SECTIONS.map((t) => {
          const active = current === t.value;
          return (
            <Button
              key={t.value}
              aria-current={active ? 'page' : undefined}
              size='compact-md'
              radius='xl'
              variant={active ? 'filled' : 'default'}
              color={active ? 'brand' : undefined}
              leftSection={<t.icon size={16} aria-hidden />}
              className='shrink-0'
              onClick={() => onOpen(t.value)}
            >
              {t.label}
            </Button>
          );
        })}
      </Box>
      {children}
    </Box>
  );
};

/** "FINANCA / FATURAT E MARRA": the small line above a Financa title. */
export const FinanceCrumb = ({ trail }: { trail: string[] }) => (
  <span className='text-caption font-bold uppercase tracking-wide text-secondary'>
    {['Financa', ...trail].join(' / ')}
  </span>
);

/**
 * Financa v2 (FINANCA_V2): the ten sections of the spec. The open section
 * is in the address (?tab=), as on the live page, so old links still land.
 */
const FinanceV2Page = () => {
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const current =
    FINANCE_SECTIONS.find((t) => t.value === asked) ?? FINANCE_SECTIONS[0]!;
  const open = (value: string) => setParams({ tab: value }, { replace: true });
  const Content = CONTENT[current.value]!;

  return (
    <FinanceShell current={current.value} onOpen={open}>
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
