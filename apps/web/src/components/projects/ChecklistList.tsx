import { Box } from '@mantine/core';
import { useState } from 'react';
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

  return (
    <Box className='flex flex-col gap-3'>
      <Box component='ul' className='-mx-2 flex flex-col'>
        {items.map((item) => (
          <ChecklistRow
            key={item.id}
            item={item}
            onToggle={() => checklist.toggle(item)}
            onPartial={() => setPartial(item)}
            onRemove={() => checklist.remove(item)}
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
    </Box>
  );
};

export default ChecklistList;
