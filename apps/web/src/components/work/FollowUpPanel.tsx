import { Box, Button, CopyButton, Group, Skeleton, Text } from '@mantine/core';
import {
  IconCheck,
  IconCopy,
  IconMailForward,
  IconSparkles,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useFollowUpDraft, useLogFollowUp } from '@/api/queries';
import { Card, SectionHeader, SectionLabel } from '@/components/common';
import { type IDependency } from '@/interfaces';
import { formatDate } from '@/utils';

const FollowUpPanel = ({ dependency }: { dependency: IDependency }) => {
  const [requested, setRequested] = useState<number | null>(null);
  const showDraft = requested === dependency.id;
  const { data: draft, isFetching } = useFollowUpDraft(
    showDraft ? dependency.id : null,
  );
  const logFollowUp = useLogFollowUp();
  const text = draft
    ? `${draft.subject ? `Subjekti: ${draft.subject}\n\n` : ''}${draft.body}`
    : '';

  return (
    <Box>
      <SectionHeader
        title='Drafti i rikujtimit'
        order={3}
        size='sm'
        description={
          <>
            Për <b className='text-default'>{dependency.waitingFor}</b>
            {dependency.project && (
              <>
                , lidhur me{' '}
                <b className='text-default'>{dependency.project.title}</b>
              </>
            )}
            .
          </>
        }
      />

      {!showDraft ? (
        <Button
          mt='md'
          fullWidth
          leftSection={<IconSparkles size={16} />}
          onClick={() => setRequested(dependency.id)}
        >
          Krijo draftin e rikujtimit
        </Button>
      ) : isFetching || !draft ? (
        <Skeleton mt='md' height={200} />
      ) : (
        <>
          <Card muted padding='none' className='mt-3 p-3'>
            {draft.subject && (
              <Text className='mb-2 text-sm'>
                <span className='text-secondary'>Subjekti: </span>
                <b>{draft.subject}</b>
              </Text>
            )}
            <Text className='whitespace-pre-wrap text-sm text-default'>
              {draft.body}
            </Text>
          </Card>
          <Text className='mt-1 text-[11px] text-tertiary'>
            Nga shablloni “{draft.templateName}”. Ndryshoje te Harta e
            proceseve.
          </Text>
          <Group mt='sm' grow>
            <CopyButton value={text}>
              {({ copied, copy }) => (
                <Button
                  variant='default'
                  leftSection={
                    copied ? <IconCheck size={16} /> : <IconCopy size={16} />
                  }
                  onClick={copy}
                >
                  {copied ? 'U kopjua' : 'Kopjo'}
                </Button>
              )}
            </CopyButton>
            <Button
              leftSection={<IconMailForward size={16} />}
              loading={logFollowUp.isPending}
              onClick={() =>
                logFollowUp.mutate({
                  id: dependency.id,
                  message: draft.subject ?? undefined,
                })
              }
            >
              Shëno si të dërguar
            </Button>
          </Group>
        </>
      )}

      <SectionLabel className='mt-5'>Historiku i rikujtimeve</SectionLabel>
      {dependency.followUps?.length ? (
        <Box
          component='ul'
          className='mt-1 flex flex-col gap-1 text-xs text-secondary'
        >
          {dependency.followUps.map((f) => (
            <li key={f.id}>
              {formatDate(f.sentAt, 'd MMM yyyy, HH:mm')}
              {f.message && ` · ${f.message}`}
            </li>
          ))}
        </Box>
      ) : (
        <Text className='mt-1 text-xs text-secondary'>
          Ende nuk ka rikujtime.
        </Text>
      )}
    </Box>
  );
};

export default FollowUpPanel;
