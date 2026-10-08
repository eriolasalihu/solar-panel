import { Anchor, Box, Text } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { ENGINEER_TEXT } from '@/config';

type OfferDownloadProps = {
  /** The last offer fetched; nothing shows until there is one. */
  file: { url: string; fileName: string } | null;
  /** The browser didn't open the tab by itself. */
  blocked: boolean;
};

/** "Shkarko ofertën": the PDF again, also when the tab was blocked. */
const OfferDownload = ({ file, blocked }: OfferDownloadProps) =>
  file && (
    <Box className='flex flex-col gap-1' aria-live='polite'>
      {blocked && (
        <Text className='text-base text-default'>
          {ENGINEER_TEXT.offerBlocked}
        </Text>
      )}
      <Anchor
        href={file.url}
        download={file.fileName}
        className='flex min-h-[44px] items-center gap-2 break-all text-base font-semibold text-navy-fg underline'
      >
        <IconDownload size={20} aria-hidden className='shrink-0' />
        Shkarko ofertën ({file.fileName})
      </Anchor>
    </Box>
  );

export default OfferDownload;
