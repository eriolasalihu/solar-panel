/**
 * The look of every control in the app's top bar (search, bell, the
 * person's chip): a white tile, 46px high with 14px corners, floating on
 * the page like a card.
 */
export const TOP_BAR_CONTROL =
  'rounded-[14px] border-0 bg-surface shadow-card ring-1 ring-line/60 transition hover:ring-line-strong';

/**
 * A page's tabs in the middle of the dark top bar (Terreni, Ofertat), the
 * look of Stoku's switch: a dark track, the open tab white. Radius and
 * height are set on the tab: there it sits outside its Tabs root, whose
 * radius it would otherwise read.
 */
export const BAR_TABS_LIST =
  '!bg-sidebar-hover !shadow-none ring-1 ring-on-sidebar/10 dark:!ring-on-sidebar/10';
export const BAR_TAB =
  '!h-8 !rounded-[11px] px-3 data-[active]:!bg-surface data-[active]:!text-navy-fg [&:not([data-active])]:!text-on-navy/80 [&:not([data-active])]:hover:!bg-on-navy/10 [&:not([data-active])]:hover:!text-on-navy lg:px-4';
