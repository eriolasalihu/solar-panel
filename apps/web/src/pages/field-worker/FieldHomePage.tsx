import { Button, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { IconArrowBackUp, IconBuildingFactory2 } from '@tabler/icons-react';
import { useMyFieldProjects, useMyFieldReports } from '@/api/queries';
import { Callout, EmptyState, LoadState } from '@/components/common';
import { MyProjectCard } from '@/components/field';
import { WeatherStrip } from '@/components/terreni';
import { FIELD_REPORT_DEADLINE_HOUR, FIELD_TEXT } from '@/config';
import { lastDraftPhase } from '@/hooks';
import { FieldReportStatus } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { firstName, formatLongDate, toApiDate } from '@/utils';

/**
 * /terren — "Projektet e mia": usually one big card with today's report
 * status and the button to report. Statuses change live (useFieldEvents
 * in the layout).
 */
const FieldHomePage = () => {
  const user = useAuthStore((s) => s.user);
  const projects = useMyFieldProjects();
  const today = toApiDate(new Date());
  const list = projects.data ?? [];
  // Returned reports of any day (today's also shows on its card).
  const returned = (useMyFieldReports().data ?? []).filter(
    (r) => r.status === FieldReportStatus.RETURNED,
  ).length;

  return (
    <div className='flex flex-col gap-4'>
      <div>
        <Title order={1} className='text-3xl font-bold text-navy-fg'>
          Mirëdita{user ? `, ${firstName(user.fullName)}` : ''}
        </Title>
        <Text className='text-lg text-secondary first-letter:uppercase'>
          {formatLongDate(new Date())} · raporti deri në ora{' '}
          {FIELD_REPORT_DEADLINE_HOUR}:00
        </Text>
      </div>

      {returned > 0 && (
        <Callout
          tone='danger'
          title={
            returned === 1
              ? 'Inxhinieri ka kthyer 1 raport'
              : `Inxhinieri ka kthyer ${returned} raporte`
          }
        >
          <Button
            component={Link}
            to={ROUTE_PATHS.TERREN_REPORTS}
            size='lg'
            h={56}
            mt='xs'
            color='danger'
            fullWidth
            leftSection={<IconArrowBackUp size={24} aria-hidden />}
          >
            Shiko dhe rregullo
          </Button>
        </Callout>
      )}

      <LoadState
        loading={projects.isLoading}
        error={projects.error ? FIELD_TEXT.loadError : null}
        rows={2}
        empty={
          list.length === 0 ? (
            <EmptyState icon={IconBuildingFactory2} title='Asnjë projekt'>
              Ende nuk je caktuar në ndonjë projekt. Fol me inxhinierin.
            </EmptyState>
          ) : null
        }
      >
        <div className='flex flex-col gap-4'>
          {list.map((project) => (
            <div key={project.projectId} className='flex flex-col gap-3'>
              <MyProjectCard
                project={project}
                hasDraft={lastDraftPhase(project.projectId, today) !== null}
              />
              <WeatherStrip projectId={project.projectId} mine />
            </div>
          ))}
        </div>
      </LoadState>
    </div>
  );
};

export default FieldHomePage;
