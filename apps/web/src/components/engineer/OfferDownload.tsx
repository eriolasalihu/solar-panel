import { Anchor, Box, Text } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { cx } from '@/components/common/cx';
import { ENGINEER_TEXT } from '@/config';

type OfferDownloadProps = {
  /** The last offer fetched; nothing shows until there is one. */
  file: { url: string; fileName: string } | null;
  /** The browser didn't open the tab by itself. */
  blocked: boolean;
  /** The split view on a computer: 14px text, 16px icon, no tap height. */
  compact?: boolean;
};

/** "Shkarko ofertën": the PDF again, also when the tab was blocked. */
const OfferDownload = ({
  file,
  blocked,
  compact = false,
}: OfferDownloadProps) =>
  file && (
    <Box className='flex flex-col gap-1' aria-live='polite'>
      {blocked && (
        <Text className={cx('text-default', compact ? 'text-sm' : 'text-base')}>
          {ENGINEER_TEXT.offerBlocked}
        </Text>
      )}
      <Anchor
        href={file.url}
        download={file.fileName}
        className={cx(
          'flex items-center break-all font-semibold text-navy-fg underline',
          compact ? 'gap-1.5 text-sm' : 'min-h-[44px] gap-2 text-base',
        )}
      >
        <IconDownload
          size={compact ? 16 : 20}
          aria-hidden
          className='shrink-0'
        />
        Shkarko ofertën ({file.fileName})
      </Anchor>
    </Box>
  );

export default OfferDownload;
