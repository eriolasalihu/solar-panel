import { Box } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { DpTable } from '@/components/common';
import { projectHeaders } from '@/config/tableHeaders';
import type { IProjectListItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import ProjectCard from './ProjectCard';

/**
 * "Të gjitha projektet": compact cards on a phone (nothing scrolls
 * sideways), the admin table (ItemCell, small pills) from a tablet up. A
 * row or card opens the profile.
 */
const ProjectsOverviewList = ({
  projects,
}: {
  projects: IProjectListItem[];
}) => {
  const navigate = useNavigate();
  return (
    <>
      <Box className='flex flex-col gap-2 md:hidden'>
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </Box>
      {/* DpTable draws its own card; this box only hides it on phones (the
          cards above stand in) and drops its top margin. */}
      <Box className='hidden md:block [&>*]:mt-0'>
        <DpTable
          headers={projectHeaders}
          data={projects}
          getRowKey={(p) => p.id}
          minWidth={820}
          onRowClick={(p) => void navigate(projectPath(p.id))}
          rowLabel={(p) => `Hap ${p.title}`}
        />
      </Box>
    </>
  );
};

export default ProjectsOverviewList;
