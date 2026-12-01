import { FinanceCostCategory, FinanceCostKind } from '@/interfaces';

// ---------- Finance office: bills received, expenses, salaries ----------

export const FINANCE_COST_CATEGORY_LABELS: Record<FinanceCostCategory, string> =
  {
    [FinanceCostCategory.MATERIAL]: 'Material',
    [FinanceCostCategory.TRANSPORT]: 'Transport',
    [FinanceCostCategory.CUSTOMS]: 'Doganë',
    [FinanceCostCategory.SUBCONTRACTOR]: 'Nënkontraktor',
    [FinanceCostCategory.RENT]: 'Qira',
    [FinanceCostCategory.UTILITIES]: 'Rrymë, ujë, internet',
    [FinanceCostCategory.FUEL]: 'Karburant',
    [FinanceCostCategory.OFFICE]: 'Zyrë',
    [FinanceCostCategory.SERVICES]: 'Shërbime',
    [FinanceCostCategory.TAXES]: 'Tatime dhe taksa',
    [FinanceCostCategory.OTHER]: 'Tjetër',
  };

export const FINANCE_COST_CATEGORY_OPTIONS = Object.values(
  FinanceCostCategory,
).map((value) => ({ value, label: FINANCE_COST_CATEGORY_LABELS[value] }));

/** The words of each kind of cost, so one tab and one form serve both. */
export const FINANCE_COST_TEXT: Record<
  FinanceCostKind,
  {
    add: string;
    edit: string;
    party: string;
    empty: string;
    search: string;
    deleteTitle: string;
  }
> = {
  [FinanceCostKind.BILL]: {
    add: 'Faturë e marrë',
    edit: 'Ndrysho faturën',
    party: 'Nga kush (furnitori)',
    empty: 'Asnjë faturë e marrë ende. Shto të parën.',
    search: 'Kërko furnitorin, numrin, përshkrimin',
    deleteTitle: 'Fshi faturën',
  },
  [FinanceCostKind.EXPENSE]: {
    add: 'Shpenzim i ri',
    edit: 'Ndrysho shpenzimin',
    party: 'Kujt iu pagua',
    empty: 'Asnjë shpenzim ende. Shto të parin.',
    search: 'Kërko përshkrimin, kujt iu pagua',
    deleteTitle: 'Fshi shpenzimin',
  },
};
