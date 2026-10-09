import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDeleteProject } from '@/api/queries';
import { ConfirmModal } from '@/components/common';
import { StockRequestModal } from '@/components/stock';
import { DependencyFormModal } from '@/components/work';
import { PROJECT_ACTIONS } from '@/config';
import { ProjectActionsContext, useProjectStageMove } from '@/hooks';
import type { IProjectDetail, ProjectDialog } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import DocumentUploadModal from './DocumentUploadModal';
import EventFormModal from './EventFormModal';
import IssueFormModal from './IssueFormModal';
import ProjectFormModal from './ProjectFormModal';
import ReportFormModal from './ReportFormModal';
import ResolveIssueModal from './ResolveIssueModal';
import StageDueModal from './StageDueModal';
import StageMoveModal from './StageMoveModal';

type ProjectActionsProviderProps = {
  project: IProjectDetail;
  children: ReactNode;
};

/**
 * Owns every dialog of a project's profile, so any section, the header or
 * the phone's bottom bar can open one through `useProjectActions()`
 * without passing callbacks around. One dialog is open at a time.
 */
const ProjectActionsProvider = ({
  project,
  children,
}: ProjectActionsProviderProps) => {
  const [dialog, setDialog] = useState<ProjectDialog | null>(null);
  const close = () => setDialog(null);
  const navigate = useNavigate();
  const move = useProjectStageMove(project);
  const deleteProject = useDeleteProject();

  const actions = useMemo(() => ({ project, open: setDialog }), [project]);
  const is = (kind: ProjectDialog['kind']) => dialog?.kind === kind;
  const id = project.id;

  return (
    <ProjectActionsContext.Provider value={actions}>
      {children}

      <ProjectFormModal opened={is('edit')} project={project} onClose={close} />
      <StageDueModal project={project} opened={is('dueDate')} onClose={close} />
      {move.next && (
        <StageMoveModal
          opened={is('advance')}
          onClose={close}
          nextLabel={move.next.label}
          force={dialog?.kind === 'advance' && dialog.force}
          progress={`${move.done} nga ${move.total}`}
          loading={move.pending}
          onConfirm={(stageMove) => move.advance(stageMove, close)}
        />
      )}
      <ReportFormModal projectId={id} opened={is('report')} onClose={close} />
      <StockRequestModal
        opened={is('material')}
        projectId={id}
        onClose={close}
      />
      <EventFormModal
        opened={is('event')}
        projectId={id}
        event={dialog?.kind === 'event' ? dialog.event : undefined}
        onClose={close}
      />
      <DocumentUploadModal
        projectId={id}
        opened={is('document')}
        onClose={close}
      />
      <IssueFormModal projectId={id} opened={is('issue')} onClose={close} />
      <ResolveIssueModal
        issue={dialog?.kind === 'resolveIssue' ? dialog.issue : null}
        onClose={close}
      />
      <DependencyFormModal opened={is('wait')} projectId={id} onClose={close} />
      <ConfirmModal
        opened={is('delete')}
        title={PROJECT_ACTIONS.delete}
        confirmLabel='Fshi'
        message={`Të fshihet "${project.title}" me listat, planin, raportet dhe dokumentet e tij? Nëse projekti ka fatura, nuk mund të fshihet. Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        loading={deleteProject.isPending}
        onClose={close}
        onConfirm={() =>
          deleteProject.mutate(id, {
            onSuccess: () => void navigate(ROUTE_PATHS.PROJECTS),
            onSettled: close,
          })
        }
      />
    </ProjectActionsContext.Provider>
  );
};

export default ProjectActionsProvider;
