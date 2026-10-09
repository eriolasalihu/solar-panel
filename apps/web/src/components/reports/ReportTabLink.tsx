import { Anchor } from '@mantine/core';
import { Link } from 'react-router-dom';
import { REPORT_TABS, type ReportTab } from '@/config';

/** A card's "Shiko «Shitja» ›": opens the tab with the whole story. */
const ReportTabLink = ({ tab }: { tab: ReportTab }) => {
  const label = REPORT_TABS.find((t) => t.value === tab)?.label ?? '';
  return (
    <Anchor
      component={Link}
      to={`?tab=${tab}`}
      className='whitespace-nowrap text-sm font-medium text-primary-fg'
    >
      Shiko «{label}» ›
    </Anchor>
  );
};

export default ReportTabLink;
