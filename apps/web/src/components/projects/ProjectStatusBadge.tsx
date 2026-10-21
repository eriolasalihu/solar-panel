import { StatusPill } from '@/components/common';
import { PROJECT_STATUS_LOOKS } from '@/config';
import type { ProjectStatus } from '@/interfaces';

/**
 * "Me vonesë", "Në pritje", "Në kohë"…: an icon and a word on a tint.
 * 'sm' in the admin lists (board cards, table, legend); the profile's
 * header keeps the default.
 */
const ProjectStatusBadge = ({
  status,
  size,
}: {
  status: ProjectStatus;
  size?: 'sm' | 'md';
}) => <StatusPill look={PROJECT_STATUS_LOOKS[status]} size={size} />;

export default ProjectStatusBadge;
