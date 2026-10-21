import { Button } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import type { FieldReport } from '@/interfaces';
import { engineerFieldProjectPath } from '@/routes/paths';
import ProjectReportsList from './ProjectReportsList';
import ReportDrawer from './ReportDrawer';

/**
 * "Raportet ditore" on a project's Terreni tab: every daily report from
 * the field (the workers' and the staff's), searchable, by state, grouped
 * by day; a row opens the whole report with its photos.
 */
const ProjectDailyReportsSection = ({ projectId }: { projectId: number }) => {
  const [open, setOpen] = useState<FieldReport | null>(null);
  return (
    <Panel
      title='Raportet ditore nga terreni'
      description='Çka u punua çdo ditë, problemet dhe nevojat, me foto.'
      compact
      action={
        <Button
          component={Link}
          to={engineerFieldProjectPath(projectId)}
          variant='subtle'
          size='sm'
          rightSection={<IconArrowRight size={16} aria-hidden />}
        >
          Hap terrenin
        </Button>
      }
    >
      <ProjectReportsList projectId={projectId} onOpen={setOpen} />
      <ReportDrawer report={open} onClose={() => setOpen(null)} />
    </Panel>
  );
};

export default ProjectDailyReportsSection;
