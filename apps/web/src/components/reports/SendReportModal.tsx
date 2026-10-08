import { Box, Button, Checkbox, Code, Group, Modal, Text } from '@mantine/core';
import { IconSend } from '@tabler/icons-react';
import { useState } from 'react';
import { useEmployees, useMailStatus, useSendReport } from '@/api/queries';
import { Callout } from '@/components/common';
import { useIsMobile } from '@/hooks';

const SendReportModal = ({
  opened,
  date,
  onClose,
}: {
  opened: boolean;
  date: string;
  onClose: () => void;
}) => {
  const isMobile = useIsMobile();
  const { data: mail } = useMailStatus();
  const { data: employees = [] } = useEmployees();
  const sendReport = useSendReport();
  const withEmail = employees.filter((e) => e.email);
  const [picked, setPicked] = useState<string[] | null>(null);
  // Default: everyone who has an email.
  const selected = picked ?? withEmail.map((e) => String(e.id));

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title='Dërgoje te ekipi'
      centered
      fullScreen={isMobile}
    >
      {mail && !mail.configured ? (
        <Callout tone='warning' title='Email-i ende nuk është konfiguruar'>
          <Text className='text-sm'>
            Shto këto cilësime te <Code>apps/api/.env</Code> dhe rinise
            backend-in:
          </Text>
          <Code block mt='xs'>
            {mail.missing.map((key) => `${key}=…`).join('\n')}
          </Code>
          <Text className='mt-2 text-xs'>
            Me Gmail përdor <Code>SMTP_HOST=smtp.gmail.com</Code>, portin 587
            dhe një fjalëkalim aplikacioni. Deri atëherë, përdor Shkarko PDF dhe
            ndaje skedarin.
          </Text>
        </Callout>
      ) : (
        <>
          <Text className='text-sm text-secondary'>
            Raporti dërgohet si PDF, me një përmbledhje të shkurtër në email.
          </Text>
          <Checkbox.Group value={selected} onChange={setPicked} mt='md'>
            <Box className='flex flex-col gap-2'>
              {employees.map((e) => (
                <Checkbox
                  key={e.id}
                  value={String(e.id)}
                  disabled={!e.email}
                  label={
                    <span>
                      {e.fullName}{' '}
                      <span className='text-xs text-secondary'>
                        {e.email ??
                          '(pa email, shtoje te Struktura e kompanisë)'}
                      </span>
                    </span>
                  }
                />
              ))}
            </Box>
          </Checkbox.Group>
        </>
      )}
      <Group justify='flex-end' mt='lg'>
        <Button variant='default' onClick={onClose}>
          Anulo
        </Button>
        <Button
          leftSection={<IconSend size={16} />}
          disabled={!mail?.configured || selected.length === 0}
          loading={sendReport.isPending}
          onClick={() =>
            sendReport.mutate(
              { date, employeeIds: selected.map(Number) },
              { onSuccess: onClose },
            )
          }
        >
          Dërgo
        </Button>
      </Group>
    </Modal>
  );
};

export default SendReportModal;
