import { useEngineerProject } from '@/api/queries';
import { DetailPanel, IconTile, StatusPill } from '@/components/common';
import type { IEngineerProject } from '@/interfaces';
import { engineerProjectPath } from '@/routes/paths';
import { engineerProjectLine, engineerStatusLook } from '@/utils';
import EngineerProjectBody from './EngineerProjectBody';

type EngineerProjectDetailProps = {
  /** The row from the list: shown at once, then the project's own fetch. */
  project: IEngineerProject;
  onClose: () => void;
};

/**
 * The right side of "Projektet" on a computer: the project's header (its
 * name links to the full page) and the same content as that page, in
 * tabs and at the admin's sizes.
 */
const EngineerProjectDetail = ({
  project: row,
  onClose,
}: EngineerProjectDetailProps) => {
  const { data } = useEngineerProject(row.id);
  const project = data ?? row;
  const look = engineerStatusLook(project);

  return (
    <DetailPanel
      media={<IconTile icon={look.icon} tone={look.tone} size='lg' />}
      title={project.name}
      titleTo={engineerProjectPath(project.id)}
      meta={
        <>
          <span>
            {engineerProjectLine(project)} · {project.client}
          </span>
          <StatusPill look={look} size='sm' />
        </>
      }
      onClose={onClose}
    >
      {/* No padding here: the body's CardTabs pad their own panels. */}
      <EngineerProjectBody project={project} compact />
    </DetailPanel>
  );
};

export default EngineerProjectDetail;
