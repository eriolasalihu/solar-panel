import { Box, Button, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { PersonAvatar, ReportPhotos, VoicePlayer } from '@/components/common';
import type { IProjectReport } from '@/interfaces';
import { formatDayLabel } from '@/utils';

type ReportItemProps = {
  report: IProjectReport;
  /** Only its author or an admin may delete it. */
  onDelete?: () => void;
};

/**
 * A field report: who and when, the text, the photos (tap to enlarge) and
 * the engineer's voice message, if any.
 */
const ReportItem = ({ report, onDelete }: ReportItemProps) => {
  return (
    <Box component='article' className='flex flex-col gap-3 py-4'>
      <Box className='flex items-center gap-3'>
        <PersonAvatar person={report.author} size={40} withTooltip={false} />
        <Box className='min-w-0 flex-1'>
          <Text className='text-base font-semibold text-default'>
            {report.author?.fullName ?? 'Pa emër'}
          </Text>
          <Text className='text-sm text-secondary'>
            {formatDayLabel(report.createdAt, { time: true })}
          </Text>
        </Box>
        {onDelete && (
          <Button
            size='md'
            variant='subtle'
            color='danger'
            aria-label='Fshi raportin'
            onClick={onDelete}
            className='px-3'
          >
            <IconTrash size={20} />
          </Button>
        )}
      </Box>
      <Text className='whitespace-pre-line text-base text-default'>
        {report.text}
      </Text>
      <ReportPhotos photos={report.photos} />
      {report.voice && (
        <VoicePlayer file={report.voice} seconds={report.voiceSeconds} />
      )}
    </Box>
  );
};

export default ReportItem;
