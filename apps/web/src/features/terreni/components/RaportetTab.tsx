import { Button, Select, Skeleton } from '@mantine/core';
import { IconClipboardText, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useTerreniReports } from '@/features/terreni/queries';
import type {
  ProjectDetail,
  ReportView,
  TerreniCapabilities,
} from '@/features/terreni/shared';
import {
  ReportRow,
  TCard,
  TCardHeader,
  TEmpty,
} from '@/features/terreni/components';

/**
 * The "Raportet" tab: every report of the project, newest first, with a
 * phase filter, each with its status chip; "Raport i ri" for whoever may
 * report.
 */
const RaportetTab = ({
  detail,
  capabilities,
  onReport,
  onOpen,
}: {
  detail: ProjectDetail;
  capabilities: TerreniCapabilities;
  onReport: () => void;
  onOpen: (report: ReportView) => void;
}) => {
  const [phase, setPhase] = useState<string | null>(null);
  const reports = useTerreniReports(detail.project.id, {
    ...(phase ? { phase } : {}),
    limit: 50,
  });
  const items = reports.data?.items ?? [];
  const fieldPhases = detail.phases.filter((p) => p.section === 'terren');

  if (!reports.isLoading && detail.reportsCount === 0) {
    return (
      <TEmpty icon={IconClipboardText}>
        <b className='text-default'>Ende nuk ka raporte nga terreni.</b>
        <div className='mt-1 text-[12.5px]'>
          Raportet fillojnë kur hapet porta e terrenit (pas fazës 7). Deri
          atëherë fazat para terrenit mbyllen nga zyra.
        </div>
      </TEmpty>
    );
  }

  return (
    <TCard padding={false} as='section' aria-label='Raportet nga terreni'>
      <div className='px-5 pt-[18px]'>
        <TCardHeader
          title='Raportet nga terreni'
          sub='Çdo raport lidhet me një fazë dhe përditëson sasitë e saj pasi inxhinieri e pranon.'
          action={
            capabilities.report ? (
              <Button
                size='xs'
                leftSection={<IconPlus size={14} aria-hidden />}
                onClick={onReport}
              >
                Raport i ri
              </Button>
            ) : undefined
          }
        />
        <Select
          className='mt-3 max-w-xs'
          size='sm'
          aria-label='Faza'
          placeholder='Të gjitha fazat'
          clearable
          value={phase}
          onChange={setPhase}
          data={fieldPhases.map((p) => ({
            value: p.code,
            label: `${p.nr} ${p.shortTitle}`,
          }))}
        />
      </div>
      <div className='mt-2'>
        {reports.isLoading ? (
          <div className='flex flex-col gap-2 px-5 pb-5' aria-busy='true'>
            <Skeleton height={64} radius={12} />
            <Skeleton height={64} radius={12} />
            <Skeleton height={64} radius={12} />
          </div>
        ) : items.length === 0 ? (
          <div className='px-5 pb-5'>
            <TEmpty icon={IconClipboardText} compact>
              Asnjë raport për këtë fazë.
            </TEmpty>
          </div>
        ) : (
          items.map((report) => (
            <ReportRow
              key={report.id}
              report={report}
              today={detail.today}
              onOpen={onOpen}
            />
          ))
        )}
      </div>
    </TCard>
  );
};

export default RaportetTab;
