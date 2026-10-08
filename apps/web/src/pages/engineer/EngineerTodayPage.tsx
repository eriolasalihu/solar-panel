import { Box, Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import {
  useEngineerProjects,
  useEngineerStock,
  useEngineerToday,
} from '@/api/queries';
import {
  DpPageHeader,
  EmptyState,
  LoadState,
  StatCard,
} from '@/components/common';
import {
  AgendaFormModal,
  AgendaList,
  ConfirmPickupModal,
  EngineerSection,
  WaitingCard,
} from '@/components/engineer';
import { ENGINEER_BUTTON, ENGINEER_LOAD_ERRORS, ENGINEER_TEXT } from '@/config';
import { useEngineerGreeting } from '@/hooks';
import type { IWaitingItem } from '@/interfaces';
import { ROUTE_PATHS, engineerProjectsPath } from '@/routes/paths';

const WAITING_ID = 'pret-nga-ty';

// "Sot": the greeting, three numbers, today's agenda and what others
// wait on from the engineer — each with the one button that does it.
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
      <DpPageHeader
        title={greeting.title}
        description={greeting.day}
        className='mb-6'
      />
      <LoadState
        loading={isLoading}
        error={isError ? ENGINEER_LOAD_ERRORS.today : null}
        empty={null}
        rows={4}
      >
        {today && (
          <>
            <Box className='grid grid-cols-3 gap-2 sm:gap-3'>
              <StatCard
                layout='compact'
                value={today.activeCount}
                label='aktive'
                to={ROUTE_PATHS.ENGINEER_PROJECTS}
                tone='neutral'
              />
              <StatCard
                layout='compact'
                value={today.lateCount}
                label='vonohet'
                to={engineerProjectsPath('late')}
                tone='danger'
                colorValue
              />
              <StatCard
                layout='compact'
                value={today.waiting.length}
                label='presin ty'
                to={`#${WAITING_ID}`}
                tone='warning'
                colorValue
              />
            </Box>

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
              <AgendaList items={today.agenda} />
            </EngineerSection>

            <EngineerSection title='Pret nga ty' id={WAITING_ID}>
              {today.waiting.length === 0 ? (
                <EmptyState>{ENGINEER_TEXT.waitingEmpty}</EmptyState>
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
