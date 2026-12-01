// What a project costs and earns (spec 6.5). Costs are shown as billed,
// never as paid: payments belong to suppliers, not to projects.

import { BasisPoints, Cents, netFromGross } from './money';

export interface ProjectMoneyInput {
  contractNetCents: Cents; // with annexes
  contractGrossCents: Cents; // with annexes
  vatBp: BasisPoints;
  /** Kalkulo budget of the accepted offer; null when there is none. */
  budgetCents: Cents | null;
  /** Σ qty × unit cost of stock issued to the project. */
  materialCents: Cents;
  /** Σ net of bills tagged to the project, less their credit notes. */
  workCents: Cents;
  /** Σ gross invoiced to the client for the project (not cancelled, less credit notes). */
  invoicedGrossCents: Cents;
  /** Σ receipts on the project's invoices. */
  collectedGrossCents: Cents;
  finished: boolean;
}

export interface ProjectMoney {
  invoicedGrossCents: Cents;
  collectedGrossCents: Cents;
  /** Contract gross less what was collected. */
  leftGrossCents: Cents;
  costSoFarCents: Cents;
  invoicedNetCents: Cents;
  collectedNetCents: Cents;
  marginSoFarCents: Cents;
  expectedMarginCents: Cents;
  /** "Financuar nga ACE"; zero or below is shown as "E mbuluar". */
  financedByAceCents: Cents;
  overBudget: boolean;
}

export const projectMoney = (p: ProjectMoneyInput): ProjectMoney => {
  const costSoFarCents = p.materialCents + p.workCents;
  const invoicedNetCents = netFromGross(p.invoicedGrossCents, p.vatBp);
  const collectedNetCents = netFromGross(p.collectedGrossCents, p.vatBp);
  const expectedCost = p.finished
    ? costSoFarCents
    : Math.max(p.budgetCents ?? 0, costSoFarCents);
  return {
    invoicedGrossCents: p.invoicedGrossCents,
    collectedGrossCents: p.collectedGrossCents,
    leftGrossCents: p.contractGrossCents - p.collectedGrossCents,
    costSoFarCents,
    invoicedNetCents,
    collectedNetCents,
    marginSoFarCents: invoicedNetCents - costSoFarCents,
    expectedMarginCents: p.contractNetCents - expectedCost,
    financedByAceCents: costSoFarCents - collectedNetCents,
    overBudget: p.budgetCents != null && costSoFarCents > p.budgetCents,
  };
};

/** Material cost: Σ qty × unit cost over the stock issued to a project. */
export const materialCost = (
  issues: readonly { qty: number; unitCostCents: Cents }[],
): Cents => issues.reduce((a, i) => a + Math.round(i.qty * i.unitCostCents), 0);

/**
 * Paratë warning: Terreni progress more than `points` above the invoiced
 * share of the contract.
 */
export const invoicingBehindWork = (
  terreniPct: number,
  invoicedGrossCents: Cents,
  contractGrossCents: Cents,
  points: number,
): boolean => {
  if (contractGrossCents <= 0) return false;
  const invoicedPct = (invoicedGrossCents * 100) / contractGrossCents;
  return terreniPct - invoicedPct > points;
};
