import { StatusPill } from '@/components/common';
import { reportLook } from '@/config';
import type { IReportWait } from '@/interfaces';
import { ReportList, ReportListItem } from '@/components/reports';

/** What we are waiting for, with how long (or until when) as a pill. */
const WaitList = ({ waits }: { waits: IReportWait[] }) => (
  <ReportList
    empty={waits.length ? null : 'Nuk po presim asgjë. Asgjë nuk po na ndal.'}
  >
    {waits.map((w, i) => (
      <ReportListItem
        key={`${w.title}-${i}`}
        title={w.title}
        meta={w.detail}
        trailing={<StatusPill look={reportLook(w.badge, w.tone)} size='sm' />}
        to={w.link}
      />
    ))}
  </ReportList>
);

export default WaitList;
