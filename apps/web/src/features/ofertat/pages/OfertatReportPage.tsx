import { IconReportAnalytics } from '@tabler/icons-react';
import { EmptyState } from '@/components/common';
import { OfertatGate, OfertatShell } from '../components';

/** "Raporti i rojës" (8.10): built in phase 4, once offers exist. */
const OfertatReportPage = () => (
  <OfertatGate>
    <OfertatShell title='Raporti i rojës'>
      <EmptyState icon={IconReportAnalytics} title='Ende pa të dhëna'>
        Raporti mbushet kur roja të ketë kontrolluar ofertat e para.
      </EmptyState>
    </OfertatShell>
  </OfertatGate>
);

export default OfertatReportPage;
