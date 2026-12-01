import {
  IconBuildingBank,
  IconBuildingStore,
  IconFileInvoice,
  IconFileText,
  IconFolder,
  IconLayoutGrid,
  IconPercentage,
  IconReceipt2,
  IconUsers,
  IconWallet,
  type Icon,
} from '@tabler/icons-react';

export type FinanceSection = { value: string; label: string; icon: Icon };

/**
 * Financa's sections, grouped as in the reference: the daily work, the
 * registers and the checks. Only names and icons, so the app sidebar can
 * list them without loading the screens (FinanceV2Page maps each value to
 * its screen). The open section is in the address: /finance?tab=<value>.
 */
export const FINANCE_GROUPS: { label: string; items: FinanceSection[] }[] = [
  {
    label: 'Puna e përditshme',
    items: [
      { value: 'pasqyra', label: 'Pasqyra', icon: IconLayoutGrid },
      {
        value: 'klientet',
        label: 'Faturat e klientëve',
        icon: IconFileInvoice,
      },
      { value: 'faturat', label: 'Faturat e marra', icon: IconReceipt2 },
      { value: 'pagesat', label: 'Pagesat & Banka', icon: IconBuildingBank },
    ],
  },
  {
    label: 'Regjistrat',
    items: [
      { value: 'shpenzimet', label: 'Shpenzimet', icon: IconWallet },
      { value: 'rrogat', label: 'Rrogat', icon: IconUsers },
      { value: 'kontratat', label: 'Kontratat', icon: IconFileText },
      { value: 'furnitoret', label: 'Furnitorët', icon: IconBuildingStore },
      { value: 'dokumentet', label: 'Dokumentet', icon: IconFolder },
    ],
  },
  {
    label: 'Kontrollet',
    items: [{ value: 'tvsh', label: 'TVSH & Mbyllja', icon: IconPercentage }],
  },
];

export const FINANCE_SECTIONS = FINANCE_GROUPS.flatMap((g) => g.items);

/** A detail page belongs to a section (the first part after /finance). */
const SECTION_OF_DETAIL: Record<string, string> = {
  kontratat: 'kontratat',
  'faturat-e-marra': 'faturat',
  kredia: 'pagesat',
  furnitoret: 'furnitoret',
};

/** The open section for an address under /finance. */
export const financeSectionOf = (pathname: string, search: string) => {
  const detail = pathname.split('/').filter(Boolean)[1];
  if (detail) return SECTION_OF_DETAIL[detail] ?? 'pasqyra';
  const asked = new URLSearchParams(search).get('tab');
  return FINANCE_SECTIONS.some((s) => s.value === asked) ? asked! : 'pasqyra';
};

export const financeSectionPath = (value: string) => `/finance?tab=${value}`;
