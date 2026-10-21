import { Button, Text } from '@mantine/core';
import {
  IconCircleCheckFilled,
  IconClipboardList,
  IconHome,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, StatusPill } from '@/components/common';
import { FIELD_PHASE_SHORT, FIELD_WORKER_REPORT_LOOKS } from '@/config';
import type { FieldReport } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import PhaseSketch from '../PhaseSketch';

/**
 * After "Dërgo": a big check, "U dërgua. Inxhinieri do ta shohë tani.", and
 * the report's status, which turns into "U pranua" (or "U kthye") live
 * when Rroni reviews it.
 */
const SentScreen = ({ report }: { report: FieldReport }) => {
  const photos = report.photos.length + report.problemPhotos.length;
  return (
    <div className='flex flex-col items-center gap-5 pt-4 text-center'>
      <IconCircleCheckFilled
        size={96}
        className='text-success-solid'
        aria-hidden
      />
      <div role='status'>
        <Text
          component='h1'
          className='text-3xl font-bold leading-tight text-navy-fg'
        >
          U dërgua.
        </Text>
        <Text className='mt-1 text-xl text-default'>
          Inxhinieri do ta shohë tani.
        </Text>
      </div>
      <Card
        padding='none'
        className='flex w-full items-center gap-3 p-4 text-left'
      >
        <PhaseSketch phase={report.phase} size='icon' className='w-16' />
        <div className='min-w-0 flex-1'>
          <Text className='text-lg font-bold text-default'>
            {FIELD_PHASE_SHORT[report.phase]} · {report.project.title}
          </Text>
          <Text className='text-base text-secondary'>
            {report.workDone}
            {photos ? ` · ${photos} foto` : ''}
          </Text>
          <div className='mt-2' aria-live='polite'>
            <StatusPill look={FIELD_WORKER_REPORT_LOOKS[report.status]} />
          </div>
        </div>
      </Card>
      <div className='flex w-full flex-col gap-3'>
        <Button
          component={Link}
          to={ROUTE_PATHS.TERREN_REPORTS}
          size='xl'
          h={64}
          color='navy'
          leftSection={<IconClipboardList size={26} aria-hidden />}
        >
          Raportet e mia
        </Button>
        <Button
          component={Link}
          to={ROUTE_PATHS.TERREN}
          size='xl'
          h={60}
          variant='default'
          leftSection={<IconHome size={26} aria-hidden />}
        >
          Kthehu te projektet
        </Button>
      </div>
    </div>
  );
};

export default SentScreen;
