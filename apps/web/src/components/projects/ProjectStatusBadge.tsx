import { StatusPill } from '@/components/common';
import { PROJECT_STATUS_LOOKS } from '@/config';
import type { ProjectStatus } from '@/interfaces';

/** "Me vonesë", "Në pritje", "Në kohë"…: an icon and a word on a tint. */
const ProjectStatusBadge = ({ status }: { status: ProjectStatus }) => (
  <StatusPill look={PROJECT_STATUS_LOOKS[status]} />
);

export default ProjectStatusBadge;
