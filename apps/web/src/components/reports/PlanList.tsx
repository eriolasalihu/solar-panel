import type { IReportPlanItem } from '@/interfaces';
import { ReportList, ReportListItem } from '@/components/reports';

/** Next week's tasks and events: the title, then "who · day". */
const PlanList = ({ items }: { items: IReportPlanItem[] }) => (
  <ReportList
    empty={
      items.length ? null : 'Ende s’ka asgjë të planifikuar për javën tjetër.'
    }
  >
    {items.map((item, i) => {
      const meta = [item.who, item.day].filter(Boolean).join(' · ');
      return (
        <ReportListItem
          key={`${item.title}-${i}`}
          title={item.title}
          meta={meta || null}
          to={item.link}
        />
      );
    })}
  </ReportList>
);

export default PlanList;
