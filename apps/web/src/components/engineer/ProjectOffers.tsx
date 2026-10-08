import { Box, Button, Text } from '@mantine/core';
import { IconFileTypePdf } from '@tabler/icons-react';
import { useCalculations, useOpenOffer } from '@/api/queries';
import { Card, LoadState } from '@/components/common';
import {
  ENGINEER_BUTTON,
  ENGINEER_LOAD_ERRORS,
  ENGINEER_TEXT,
  OFFERS_SHOWN,
} from '@/config';
import { useOfferPdf } from '@/hooks';
import { formatDayLabel, offerLine, offerNumber } from '@/utils';
import OfferDownload from './OfferDownload';

/** "Ofertat": the project's latest saved calculations, each with its PDF. */
const ProjectOffers = ({ projectId }: { projectId: number }) => {
  const { data = [], isLoading, isError } = useCalculations(projectId);
  const open = useOpenOffer();
  const pdf = useOfferPdf();

  const show = (calculationId: number) => {
    const tab = pdf.begin();
    open.mutate(calculationId, { onSuccess: tab.done, onError: tab.fail });
  };

  return (
    <LoadState
      loading={isLoading}
      error={isError ? ENGINEER_LOAD_ERRORS.offers : null}
      empty={data.length === 0 ? ENGINEER_TEXT.offersEmpty : null}
      rows={2}
    >
      <Box component='ol' className='flex flex-col gap-2'>
        {data.slice(0, OFFERS_SHOWN).map((c) => (
          <Card
            component='li'
            key={c.id}
            padding='none'
            className='flex flex-wrap items-center justify-between gap-3 p-4'
          >
            <Box className='min-w-[11rem] flex-1'>
              <Text className='text-base font-semibold text-default'>
                {offerNumber(c)} · {c.clientName}
              </Text>
              <Text className='text-base text-secondary'>{offerLine(c)}</Text>
              <Text className='text-sm text-secondary'>
                {formatDayLabel(c.createdAt, { time: true })}
              </Text>
            </Box>
            <Button
              size='md'
              mih={44}
              variant='light'
              leftSection={<IconFileTypePdf size={20} aria-hidden />}
              loading={open.isPending && open.variables === c.id}
              onClick={() => show(c.id)}
              {...ENGINEER_BUTTON.inkText}
            >
              Hap PDF
            </Button>
          </Card>
        ))}
      </Box>
      <Box className='mt-2'>
        <OfferDownload file={pdf.file} blocked={pdf.blocked} />
      </Box>
    </LoadState>
  );
};

export default ProjectOffers;
