import { Box, Button, Text } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import {
  useEngineerProjects,
  useEngineerStock,
  useEngineerToday,
} from '@/api/queries';
import { DpPageHeader, LoadState } from '@/components/common';
import {
  AgendaFormModal,
  AgendaList,
  ConfirmPickupModal,
  EngineerSection,
  TodayCounts,
  WaitingCard,
} from '@/components/engineer';
import { ENGINEER_BUTTON, ENGINEER_LOAD_ERRORS } from '@/config';
import { useEngineerGreeting } from '@/hooks';
import type { IWaitingItem } from '@/interfaces';

const WAITING_ID = 'pret-nga-ty';

// "Sot": the greeting, three numbers, today's agenda and what others
// wait on from the engineer — each with the one button that does it.
// The date is left to the top bar, so the agenda starts higher up.
const EngineerTodayPage = () => {
  const greeting = useEngineerGreeting();
  const { data: today, isLoading, isError } = useEngineerToday();
  const { data: projects = [] } = useEngineerProjects();
  const { data: stock } = useEngineerStock();
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const confirming = stock?.requests.find((r) => r.id === confirmId) ?? null;

  const onConfirm = (item: IWaitingItem) => setConfirmId(item.requestId);

  return (
    <>
      <DpPageHeader title={greeting.title} className='mb-4' />
      <LoadState
        loading={isLoading}
        error={isError ? ENGINEER_LOAD_ERRORS.today : null}
        empty={null}
        rows={4}
      >
        {today && (
          <>
            <TodayCounts
              active={today.activeCount}
              late={today.lateCount}
              waiting={today.waiting.length}
              waitingId={WAITING_ID}
            />

            <EngineerSection
              title='Agjenda e ditës'
              action={
                <Button
                  size='md'
                  variant='subtle'
                  {...ENGINEER_BUTTON.inkText}
                  leftSection={<IconPlus size={20} aria-hidden />}
                  onClick={() => setAdding(true)}
                >
                  Shto në agjendë
                </Button>
              }
            >
              <AgendaList items={today.agenda} projects={projects} />
            </EngineerSection>

            <EngineerSection title='Pret nga ty' id={WAITING_ID}>
              {today.waiting.length === 0 ? (
                // Nothing to do is good news, said in one quiet line.
                <Text className='text-base text-secondary'>
                  Askush nuk pret nga ti. <span aria-hidden>✓</span>
                </Text>
              ) : (
                <Box component='ul' className='flex flex-col gap-3'>
                  {today.waiting.map((item) => (
                    <li key={item.id}>
                      <WaitingCard item={item} onConfirm={onConfirm} />
                    </li>
                  ))}
                </Box>
              )}
            </EngineerSection>
          </>
        )}
      </LoadState>

      <AgendaFormModal
        opened={adding}
        onClose={() => setAdding(false)}
        projects={projects}
      />
      <ConfirmPickupModal
        request={confirming}
        onClose={() => setConfirmId(null)}
      />
    </>
  );
};

export default EngineerTodayPage;
