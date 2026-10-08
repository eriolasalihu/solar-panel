import { createContext, useContext } from 'react';
import type { IProjectDetail, ProjectDialog } from '@/interfaces';

/** The open project and a way to open one of its dialogs. */
interface ProjectActions {
  project: IProjectDetail;
  open: (dialog: ProjectDialog) => void;
}

/** See ProjectActionsProvider. */
export const ProjectActionsContext = createContext<ProjectActions | null>(null);

export function useProjectActions() {
  const actions = useContext(ProjectActionsContext);
  if (!actions) {
    throw new Error(
      'useProjectActions must be used inside ProjectActionsProvider',
    );
  }
  return actions;
}
