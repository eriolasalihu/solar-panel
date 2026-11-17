import { Box } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { DpPagination, DpTable } from '@/components/common';
import { projectHeaders } from '@/config/tableHeaders';
import { usePagination } from '@/hooks';
import type { IProjectListItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { ProjectListCard } from '@/components/projects';

/**
 * "Të gjitha projektet": compact cards on a phone (nothing scrolls
 * sideways), the admin table (ItemCell, small pills) from a tablet up,
 * in pages of 10 under both. A row or card opens the profile.
 */
const ProjectsOverviewList = ({
  projects,
}: {
  projects: IProjectListItem[];
}) => {
  const navigate = useNavigate();
  const page = usePagination(projects);
  return (
    <Box className='flex flex-col gap-3'>
      <Box className='flex flex-col gap-2.5 md:hidden'>
        {page.pageItems.map((project) => (
          <ProjectListCard key={project.id} project={project} />
        ))}
      </Box>
      {/* DpTable draws its own card; this box only hides it on phones (the
          cards above stand in) and drops its top margin. */}
      <Box className='hidden md:block [&>*]:mt-0'>
        <DpTable
          headers={projectHeaders}
          data={page.pageItems}
          getRowKey={(p) => p.id}
          minWidth={820}
          onRowClick={(p) => void navigate(projectPath(p.id))}
          rowLabel={(p) => `Hap ${p.title}`}
        />
      </Box>
      <DpPagination pagination={page} />
    </Box>
  );
};

export default ProjectsOverviewList;
