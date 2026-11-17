import { Box, Button, Text } from '@mantine/core';
import { IconFileTypePdf } from '@tabler/icons-react';
import { useCalculations, useOpenOffer } from '@/api/queries';
import {
  Card,
  EmptyState,
  IconTile,
  ItemCell,
  LoadState,
} from '@/components/common';
import {
  ENGINEER_BUTTON,
  ENGINEER_LOAD_ERRORS,
  ENGINEER_TEXT,
  OFFERS_SHOWN,
} from '@/config';
import { useOfferPdf } from '@/hooks';
import { formatDayLabel, offerLine, offerNumber } from '@/utils';
import { OfferDownload } from '@/components/engineer';

type ProjectOffersProps = {
  projectId: number;
  /**
   * The split view on a computer: one card of 14px rows (ItemCell with a
   * small PDF tile) instead of a big card per offer.
   */
  compact?: boolean;
  /** Keeps only some offers by their date (a project stage); with its empty line. */
  filter?: { keep: (createdAt: string) => boolean; emptyText: string };
};

/** "Ofertat": the project's latest saved calculations, each with its PDF. */
const ProjectOffers = ({
  projectId,
  compact = false,
  filter,
}: ProjectOffersProps) => {
  const { data: all = [], isLoading, isError } = useCalculations(projectId);
  const data = filter ? all.filter((c) => filter.keep(c.createdAt)) : all;
  const open = useOpenOffer();
  const pdf = useOfferPdf();

  const show = (calculationId: number) => {
    const tab = pdf.begin();
    open.mutate(calculationId, { onSuccess: tab.done, onError: tab.fail });
  };

  const offers = data.slice(0, OFFERS_SHOWN);
  // LoadState writes a plain string at phone size; the panel's is admin size.
  const emptyCompact = (
    <EmptyState icon={IconFileTypePdf} compact>
      {ENGINEER_TEXT.offersEmpty}
    </EmptyState>
  );

  return (
    <LoadState
      loading={isLoading}
      error={isError ? ENGINEER_LOAD_ERRORS.offers : null}
      empty={
        data.length === 0
          ? filter && all.length > 0
            ? filter.emptyText
            : compact
              ? emptyCompact
              : ENGINEER_TEXT.offersEmpty
          : null
      }
      rows={2}
    >
      {compact ? (
        <Card
          component='ol'
          padding='none'
          className='divide-y divide-line overflow-hidden'
        >
          {offers.map((c) => (
            <Box
              component='li'
              key={c.id}
              className='flex items-center justify-between gap-3 px-4 py-2.5'
            >
              <ItemCell
                media={
                  <IconTile icon={IconFileTypePdf} tone='primary' size='sm' />
                }
                title={`${offerNumber(c)} · ${c.clientName}`}
                subtitle={`${offerLine(c)} · ${formatDayLabel(c.createdAt, { time: true })}`}
              />
              <Button
                size='xs'
                variant='light'
                className='shrink-0'
                leftSection={<IconFileTypePdf size={16} aria-hidden />}
                loading={open.isPending && open.variables === c.id}
                onClick={() => show(c.id)}
                aria-label={`Hap PDF: ${offerNumber(c)}`}
                {...ENGINEER_BUTTON.inkText}
              >
                Hap PDF
              </Button>
            </Box>
          ))}
        </Card>
      ) : (
        <Box component='ol' className='flex flex-col gap-2'>
          {offers.map((c) => (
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
      )}
      <Box className={compact ? 'mt-3' : 'mt-2'}>
        <OfferDownload
          file={pdf.file}
          blocked={pdf.blocked}
          compact={compact}
        />
      </Box>
    </LoadState>
  );
};

export default ProjectOffers;
