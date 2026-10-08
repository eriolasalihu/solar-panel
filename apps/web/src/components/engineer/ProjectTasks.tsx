import { PHASE_LABELS } from '@/config';
import { useEngineerTasks } from '@/hooks';
import type { IEngineerProject } from '@/interfaces';
import EngineerSection from './EngineerSection';
import RemainingCard from './RemainingCard';
import TaskList from './TaskList';
import TaskProgressModal from './TaskProgressModal';

type ProjectTasksProps = {
  project: IEngineerProject;
  /**
   * 'remaining': the yellow "çka mbetet" card (project page);
   * 'checklist': the whole list with big checkboxes (Terreni).
   */
  variant: 'remaining' | 'checklist';
};

/** The current phase's checklist, ticked in place. */
const ProjectTasks = ({ project, variant }: ProjectTasksProps) => {
  const tasks = useEngineerTasks(project);
  return (
    <>
      {variant === 'remaining' ? (
        <RemainingCard
          project={project}
          open={tasks.open}
          onToggle={tasks.toggle}
          pendingId={tasks.pendingId}
        />
      ) : (
        <EngineerSection
          title={`Lista e kontrollit · ${PHASE_LABELS[project.phase]}`}
        >
          <TaskList
            tasks={project.tasks}
            onToggle={tasks.toggle}
            pendingId={tasks.pendingId}
          />
        </EngineerSection>
      )}
      <TaskProgressModal
        task={tasks.measuring}
        onClose={tasks.closeMeasuring}
        onSave={tasks.saveProgress}
        loading={tasks.saving}
      />
    </>
  );
};

export default ProjectTasks;
