import { ActionIcon, Box, Text, UnstyledButton } from '@mantine/core';
import { IconPin, IconPinFilled } from '@tabler/icons-react';
import { useUpdateEngineerNote } from '@/api/queries';
import { Card, TagPill } from '@/components/common';
import type { IEngineerNote } from '@/interfaces';
import { apiFileUrl, pluralize, timeAgo } from '@/utils';

/** Thumbnails shown on the card; the rest are counted (+3). */
const THUMBS = 4;

type NoteCardProps = {
  note: IEngineerNote;
  onOpen: (note: IEngineerNote) => void;
};

/**
 * One note in the notebook: its title (or first line), the text in three
 * lines, its photos as small squares, the project and when it last
 * changed. Tapping opens it; the pin keeps it on top.
 */
const NoteCard = ({ note, onOpen }: NoteCardProps) => {
  const update = useUpdateEngineerNote();
  const [firstLine, ...rest] = note.body.split('\n');
  // A note that is only photos is named by them.
  const heading =
    note.title ?? (firstLine || pluralize(note.photos.length, 'foto', 'foto'));
  const extra = note.photos.length - THUMBS;
  const preview = note.title ? note.body : rest.join('\n').trim();

  return (
    <Card padding='none' className='relative'>
      <UnstyledButton
        onClick={() => onOpen(note)}
        className='block w-full rounded-2xl p-4 pr-14 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        <Text className='line-clamp-1 text-base font-semibold text-default'>
          {heading}
        </Text>
        {preview && (
          <Text className='mt-1 line-clamp-3 whitespace-pre-line text-sm text-secondary'>
            {preview}
          </Text>
        )}
        {note.photos.length > 0 && (
          <Box className='mt-3 flex gap-2'>
            {note.photos.slice(0, THUMBS).map((photo, i) => (
              <Box key={photo.id} className='relative'>
                <img
                  src={apiFileUrl(photo.url)}
                  alt=''
                  loading='lazy'
                  className='h-16 w-16 rounded-lg bg-surface-muted object-cover ring-1 ring-line'
                />
                {i === THUMBS - 1 && extra > 0 && (
                  <span className='absolute inset-0 flex items-center justify-center rounded-lg bg-black/50 text-sm font-semibold text-white'>
                    +{extra}
                  </span>
                )}
              </Box>
            ))}
          </Box>
        )}
        <Box className='mt-3 flex flex-wrap items-center gap-2'>
          {note.project && <TagPill label={note.project.title} />}
          <Text className='text-xs text-tertiary'>
            {timeAgo(note.updatedAt)}
          </Text>
        </Box>
      </UnstyledButton>
      <ActionIcon
        variant='subtle'
        size={40}
        aria-label={note.pinned ? 'Hiqe nga lart' : 'Fiksoje lart'}
        aria-pressed={note.pinned}
        loading={update.isPending}
        onClick={() => update.mutate({ id: note.id, pinned: !note.pinned })}
        className={`absolute right-2 top-2 ${note.pinned ? 'text-primary-fg' : 'text-tertiary'}`}
      >
        {note.pinned ? (
          <IconPinFilled size={20} aria-hidden />
        ) : (
          <IconPin size={20} aria-hidden />
        )}
      </ActionIcon>
    </Card>
  );
};

export default NoteCard;
