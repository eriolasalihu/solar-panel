import { TextInput } from '@mantine/core';
import { useEffect, useState } from 'react';
import { FormModal } from '@/components/common';
import type { IChecklistItem } from '@/interfaces';

type ChecklistNoteModalProps = {
  item: IChecklistItem | null;
  onClose: () => void;
  onSave: (note: string) => void;
};

/** "Pjesërisht": marks an item half done, with how far it got. */
const ChecklistNoteModal = ({
  item,
  onClose,
  onSave,
}: ChecklistNoteModalProps) => {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (item) setNote(item.note ?? '');
  }, [item]);

  return (
    <FormModal
      opened={Boolean(item)}
      onClose={onClose}
      title='Pjesërisht e kryer'
      size='md'
      onSubmit={(e) => {
        e.preventDefault();
        onSave(note.trim());
      }}
      submitLabel='Ruaj'
      summary={
        item ? `«${item.label}» do të shënohet si pjesërisht e kryer.` : ''
      }
    >
      <TextInput
        size='md'
        label='Sa është bërë? (nuk është e detyrueshme)'
        placeholder='p.sh. 64 nga 96'
        maxLength={200}
        data-autofocus
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

export default ChecklistNoteModal;
