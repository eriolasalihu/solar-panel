import { Box } from '@mantine/core';
import { useState } from 'react';
import { ConfirmModal } from '@/components/common';
import { STAGE_BY_KEY } from '@/config';
import { useProjectChecklist } from '@/hooks';
import type { IChecklistItem, ProjectStage } from '@/interfaces';
import AddChecklistItem from './AddChecklistItem';
import ChecklistNoteModal from './ChecklistNoteModal';
import ChecklistRow from './ChecklistRow';

type ChecklistListProps = {
  projectId: number;
  stage: ProjectStage;
  items: IChecklistItem[];
};

/** A stage's checklist: tappable rows, then "Shto pikë". */
const ChecklistList = ({ projectId, stage, items }: ChecklistListProps) => {
  const checklist = useProjectChecklist(projectId);
  const [partial, setPartial] = useState<IChecklistItem | null>(null);
  const [removing, setRemoving] = useState<IChecklistItem | null>(null);

  return (
    <Box className='flex flex-col gap-2'>
      <Box component='ul' className='-mx-2 flex flex-col'>
        {items.map((item) => (
          <ChecklistRow
            key={item.id}
            item={item}
            onToggle={() => checklist.toggle(item)}
            onPartial={() => setPartial(item)}
            onRemove={() => setRemoving(item)}
          />
        ))}
      </Box>
      <AddChecklistItem
        stageLabel={STAGE_BY_KEY[stage].label}
        adding={checklist.adding}
        onAdd={(label, onSuccess) => checklist.add(stage, label, onSuccess)}
      />
      <ChecklistNoteModal
        item={partial}
        onClose={() => setPartial(null)}
        onSave={(note) => {
          if (partial) checklist.setPartial(partial, note);
          setPartial(null);
        }}
      />
      <ConfirmModal
        opened={removing !== null}
        title='Hiq pikën'
        message={`Të hiqet «${removing?.label ?? ''}» nga lista? Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        confirmLabel='Po, hiqe'
        loading={checklist.removing}
        onClose={() => setRemoving(null)}
        onConfirm={() =>
          removing && checklist.remove(removing, () => setRemoving(null))
        }
      />
    </Box>
  );
};

export default ChecklistList;
