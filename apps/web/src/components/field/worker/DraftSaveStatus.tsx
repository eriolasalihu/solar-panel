import { Text } from '@mantine/core';
import {
  IconCloudCheck,
  IconCloudUpload,
  IconDeviceMobile,
} from '@tabler/icons-react';
import type { DraftServerState } from '@/hooks';
import { formatSavedAt } from '@/utils';

type DraftSaveStatusProps = {
  server: DraftServerState;
  serverAt: string | null;
  /** The phone's own save (localStorage). */
  savedAt: string | null;
  /** Admin size (staff's report form). */
  compact?: boolean;
};

/**
 * The tiny line under "Dërgo": "Duke ruajtur…" while the text is on its
 * way to the server, "Ruajtur · 14:32" once it is there, "Ruajtur në
 * telefon 14:32" offline. Nothing before the first change.
 */
const DraftSaveStatus = ({
  server,
  serverAt,
  savedAt,
  compact = false,
}: DraftSaveStatusProps) => {
  const size = compact ? 16 : 20;
  const [Icon, label] =
    server === 'pending' || server === 'saving'
      ? [IconCloudUpload, 'Duke ruajtur…']
      : server === 'saved' && serverAt
        ? [IconCloudCheck, `Ruajtur · ${formatSavedAt(serverAt)}`]
        : savedAt
          ? [IconDeviceMobile, `Ruajtur në telefon ${formatSavedAt(savedAt)}`]
          : [null, null];
  if (!Icon) return null;

  return (
    <Text
      aria-live='polite'
      className={`flex items-center justify-center gap-1.5 text-secondary ${
        compact ? 'text-xs' : 'text-base'
      }`}
    >
      <Icon size={size} aria-hidden />
      {label}
    </Text>
  );
};

export default DraftSaveStatus;
