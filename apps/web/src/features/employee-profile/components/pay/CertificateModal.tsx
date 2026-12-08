import { Box, FileInput, Text, TextInput } from '@mantine/core';
import { IconPaperclip } from '@tabler/icons-react';
import { useState } from 'react';
import { DayInput, FormModal } from '@/components/common';
import { useAddCertificate } from '../../queries';
import { ACCEPT, type Close, submit } from '../../shared/form';

export const CertificateModal = ({
  opened,
  onClose,
  employeeId,
  asOwner,
  name: initialName = '',
}: Close & { employeeId: number; asOwner: boolean; name?: string }) => {
  const add = useAddCertificate(employeeId);
  const [name, setName] = useState(initialName);
  const [issuedOn, setIssuedOn] = useState<string | null>(null);
  const [expiresOn, setExpiresOn] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const wrongOrder = Boolean(issuedOn && expiresOn && expiresOn < issuedOn);
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={initialName ? 'Ngarko të renë' : 'Shto certifikatë'}
      submitLabel='Shto'
      submitColor='navy'
      loading={add.isPending}
      disabled={name.trim().length < 2 || wrongOrder}
      summary={
        asOwner
          ? 'E shtuar nga pronari: konfirmohet menjëherë.'
          : 'Pronarët njoftohen dhe e konfirmojnë.'
      }
      onSubmit={submit(() =>
        add.mutate(
          { input: { name: name.trim(), issuedOn, expiresOn }, file },
          { onSuccess: onClose },
        ),
      )}
    >
      <TextInput
        label='Emri'
        required
        placeholder='p.sh. Siguria në punë: puna në lartësi'
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
      />
      <Box className='grid gap-4 sm:grid-cols-2'>
        <DayInput label='Lëshuar më' value={issuedOn} onChange={setIssuedOn} />
        <DayInput
          label='Vlen deri më'
          value={expiresOn}
          onChange={setExpiresOn}
        />
      </Box>
      {wrongOrder && (
        <Text role='alert' className='text-sm text-danger-fg'>
          Data e skadimit është para lëshimit.
        </Text>
      )}
      <FileInput
        label='Certifikata'
        placeholder='PDF ose foto · opsionale'
        accept={ACCEPT}
        clearable
        leftSection={<IconPaperclip size={16} aria-hidden />}
        value={file}
        onChange={setFile}
      />
    </FormModal>
  );
};
