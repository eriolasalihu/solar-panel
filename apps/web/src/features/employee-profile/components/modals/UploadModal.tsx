import { FileInput, Select, Text, TextInput } from '@mantine/core';
import { IconPaperclip } from '@tabler/icons-react';
import { useState } from 'react';
import { FormModal } from '@/components/common';
import type { EmployeeDocKind } from '../../api/employeeProfile';
import { useUploadDocument } from '../../queries';
import { DOCUMENT_KIND_LABEL } from '../../shared/profileText';
import { ACCEPT, type Close, submit, trim } from '../../shared/form';

export const UploadModal = ({
  opened,
  onClose,
  employeeId,
  kinds,
  kind: initialKind,
}: Close & {
  employeeId: number;
  kinds: EmployeeDocKind[];
  kind?: EmployeeDocKind;
}) => {
  const upload = useUploadDocument(employeeId);
  // Contracts and annexes come with their facts, from Punësimi.
  const choices: EmployeeDocKind[] = kinds.filter(
    (k) => k !== 'KONTRATE' && k !== 'ANEKS',
  );
  const [kind, setKind] = useState<EmployeeDocKind | null>(
    initialKind && choices.includes(initialKind)
      ? initialKind
      : (choices[0] ?? null),
  );
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Ngarko dokument'
      submitLabel='Ngarko'
      submitColor='navy'
      loading={upload.isPending}
      disabled={!kind || !file}
      summary='Kontrata dhe anekset shtohen te Punësimi, bashkë me datat e tyre.'
      onSubmit={submit(
        () =>
          kind &&
          file &&
          upload.mutate(
            { kind, file, note: trim(note) || undefined },
            { onSuccess: onClose },
          ),
      )}
    >
      <Select
        label='Dokumenti'
        allowDeselect={false}
        data={choices.map((k) => ({ value: k, label: DOCUMENT_KIND_LABEL[k] }))}
        value={kind}
        onChange={(v) => setKind(v as EmployeeDocKind)}
      />
      {kind === 'RAPORT_MJEKU' && (
        <Text className='text-sm text-secondary'>
          Vetëm letra e mjekut. Asnjë diagnozë nuk shkruhet në aplikacion.
        </Text>
      )}
      <FileInput
        label='Skedari'
        required
        placeholder='PDF, foto ose Word · deri 20 MB'
        accept={ACCEPT}
        clearable
        leftSection={<IconPaperclip size={16} aria-hidden />}
        value={file}
        onChange={setFile}
      />
      <TextInput
        label='Shënim'
        placeholder='Opsionale'
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};
