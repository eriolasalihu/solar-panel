/**
 * Financa's tables inside a card (summaries, plans, ledgers) share one
 * look with the lists' shared table (DpTable): small grey headers, normal
 * text, a thin line between rows, a soft highlight under the pointer, no
 * stripes. TABLE_TH/TABLE_TD for hand-built <table>s; FinanceTable for
 * Mantine's Table.
 */
export const TABLE_TH =
  'px-3 py-3 text-left text-caption font-semibold text-secondary';
export const TABLE_TD = 'px-3 py-3 align-top text-sub text-default';
/** A body row: the line under it and the hover. */
export const TABLE_ROW =
  'border-b border-line transition-colors hover:bg-surface-hover';
