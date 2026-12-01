import { StockRole } from '@prisma/client';

// Financa v2: the flag, and who may do what (spec section 9). The ONE place
// for it: the API checks and the flags the page gets (`can`) both read this.
// Roles come from what the app already has: User.stockRole, plus
// User.customsFinance for Financa (Erza).

/**
 * FINANCA_V2. Off (the default): the live Financa works exactly as before
 * and every v2 route answers 404. Read on every call (tests, no restart).
 */
export const financaV2Enabled = () =>
  ['1', 'true', 'on', 'yes'].includes(
    (process.env.FINANCA_V2 ?? '').trim().toLowerCase(),
  );

export const FinanceRole = {
  ADMIN: 'ADMIN', // Edon, Vigan
  FINANCE: 'FINANCE', // Erza
  ENGINEER: 'ENGINEER', // Rroni, Agoni: only Paratë of their projects
  LOGISTICS: 'LOGISTICS', // Besi: bills tagged stock
} as const;
export type FinanceRole = (typeof FinanceRole)[keyof typeof FinanceRole];

export interface FinanceUser {
  id: number;
  stockRole: StockRole;
  customsFinance: boolean;
}

export const financeUserSelect = {
  id: true,
  stockRole: true,
  customsFinance: true,
} as const;

export function financeRolesOf(user: FinanceUser): FinanceRole[] {
  const roles: FinanceRole[] = [];
  if (user.stockRole === StockRole.ADMIN) roles.push(FinanceRole.ADMIN);
  if (user.customsFinance) roles.push(FinanceRole.FINANCE);
  if (user.stockRole === StockRole.MANAGER) roles.push(FinanceRole.LOGISTICS);
  if (user.stockRole === StockRole.REQUESTER) roles.push(FinanceRole.ENGINEER);
  return roles;
}

const { ADMIN, FINANCE, ENGINEER } = FinanceRole;

/**
 * Rule A-3: owners look, they do not approve. The only two owner decisions
 * are "Faturo" on a këst and the decision on a contested bill.
 */
export const FINANCE_ACTIONS = {
  /** Every Financa tab. */
  view: [ADMIN, FINANCE],
  /** Contracts, këste, annexes, partners' fiscal data. */
  writeContracts: [ADMIN, FINANCE],
  /** Mark a këst ready by hand (signal MANUAL). */
  markReady: [ADMIN],
  /** "Faturo": an owner tells Erza to issue the invoice in Pro-Data. */
  faturo: [ADMIN],
  /** Add a Pro-Data invoice, "Shëno të paguar", credit notes, documents. */
  writeInvoices: [ADMIN, FINANCE],
  /** Bills, suppliers' data and bank accounts, credit notes (phase 2). */
  writeBills: [ADMIN, FINANCE],
  /** Supplier payments by hand (phase 2) and from the bank (phase 3). */
  payOut: [ADMIN, FINANCE],
  /** Decide a contested bill (phase 2). */
  decideContested: [ADMIN],
  /** Bank Excel import, linking lines, bank accounts, loan and overdraft,
   *  tax calendar, kartela comparison (phase 3). */
  importBank: [ADMIN, FINANCE],
  /** Projektet → Paratë (phase 4). Engineers only for their own projects
   *  (Terreni member or manager; checked per project). */
  viewProjectMoney: [ADMIN, FINANCE, ENGINEER],
  /** Planned payments (phase 3). */
  planPayments: [ADMIN, FINANCE],
  /** Section 11 settings. */
  changeSettings: [ADMIN],
  /** Salary amounts per person (rule A-11). */
  seeSalaries: [ADMIN, FINANCE],
} as const satisfies Record<string, readonly FinanceRole[]>;

export type FinanceAction = keyof typeof FINANCE_ACTIONS;

export const financeCan = (user: FinanceUser, action: FinanceAction) => {
  const allowed: readonly FinanceRole[] = FINANCE_ACTIONS[action];
  return financeRolesOf(user).some((role) => allowed.includes(role));
};

/** Every action as a flag, for the page. */
export const financePermissionsOf = (user: FinanceUser) =>
  Object.fromEntries(
    (Object.keys(FINANCE_ACTIONS) as FinanceAction[]).map((action) => [
      action,
      financeCan(user, action),
    ]),
  ) as Record<FinanceAction, boolean>;
