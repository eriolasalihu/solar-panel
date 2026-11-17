import { Button, Skeleton, Text, Title } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Callout } from '@/components/common';
import { getApiErrorMessage } from '@/utils';
import { createTerreniApi } from '@/features/terreni/api';
import { Banner, ReportForm } from '@/features/terreni/components';
import { useReporterContext } from '@/features/terreni/queries';
import { TERRENI_PATHS } from '../routes';

/**
 * /raportuesi/raporto/:phaseCode — the reporter's daily report, a full
 * page on the phone (big fields, the camera button, the sticky send bar).
 */
const ReporterReportPage = () => {
  const { phaseCode = null } = useParams<{ phaseCode: string }>();
  const navigate = useNavigate();
  const context = useReporterContext();
  const data = context.data;
  const phase =
    data?.reportablePhases.find((p) => p.phase.code === phaseCode) ?? null;

  return (
    <div className='flex flex-col gap-4'>
      <Button
        component={Link}
        to={TERRENI_PATHS.REPORTER}
        variant='subtle'
        color='neutral'
        size='md'
        className='-ml-2 self-start font-semibold text-default'
        leftSection={<IconArrowLeft size={20} aria-hidden />}
      >
        Kthehu
      </Button>
      {context.isLoading ? (
        <div
          className='flex flex-col gap-3'
          aria-busy='true'
          aria-label='Duke u ngarkuar'
        >
          <Skeleton height={32} width='70%' />
          <Skeleton height={420} radius={18} />
        </div>
      ) : context.isError ? (
        <Callout tone='danger' role='alert'>
          {getApiErrorMessage(context.error)}
        </Callout>
      ) : data ? (
        <>
          <div>
            <Text className='text-sm font-semibold text-secondary'>
              {data.project?.title} · raport nga terreni
            </Text>
            <Title
              order={1}
              className='mt-0.5 text-2xl font-extrabold text-default'
            >
              {phase
                ? `Raporto për fazën ${phase.phase.nr} — ${phase.phase.shortTitle}`
                : 'Raporto'}
            </Title>
          </div>
          {!data.gateOpen ? (
            <Banner tone='info'>
              Porta e terrenit është e mbyllur — puna në terren fillon pas
              porosisë (6) dhe piketimit (7).
            </Banner>
          ) : data.reportablePhases.length === 0 ? (
            <Banner tone='info'>
              Asnjë fazë në terren nuk pranon raporte tani.
            </Banner>
          ) : (
            <ReportForm
              layout='page'
              scope={{ kind: 'my' }}
              projectTitle={data.project?.title ?? ''}
              phases={data.reportablePhases}
              initialPhase={phaseCode}
              today={data.today}
              reporterLabel={`${data.user.fullName} · ${data.user.contractor ?? 'nënkontraktori'}`}
              check={(input) => createTerreniApi().checkMyReport(input)}
              onDone={() =>
                void navigate(TERRENI_PATHS.REPORTER, { replace: true })
              }
              onCancel={() => void navigate(TERRENI_PATHS.REPORTER)}
            />
          )}
        </>
      ) : null}
    </div>
  );
};

export default ReporterReportPage;
