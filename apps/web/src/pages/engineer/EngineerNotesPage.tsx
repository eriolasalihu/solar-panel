import { Box, Button } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconCamera, IconNotebook, IconPlus } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { useCreateEngineerNote, useEngineerNotes } from '@/api/queries';
import {
  DpPageHeader,
  EmptyState,
  LoadState,
  SearchInput,
  SectionLabel,
} from '@/components/common';
import { NoteCard, NoteFormModal } from '@/components/engineer';
import { PHOTO_MAX_SIDE } from '@/config';
import { useOpenParam } from '@/hooks';
import type { IEngineerNote } from '@/interfaces';
import { resizeImage } from '@/utils';

const NoteList = ({
  notes,
  onOpen,
}: {
  notes: IEngineerNote[];
  onOpen: (note: IEngineerNote) => void;
}) => (
  <Box component='ul' className='flex flex-col gap-3'>
    {notes.map((note) => (
      <li key={note.id}>
        <NoteCard note={note} onOpen={onOpen} />
      </li>
    ))}
  </Box>
);

// "Shënime": the engineer's notebook. "Foto" takes a photo straight as a
// note; a search, the pinned notes on top, then the rest, newest first; a
// note opens in the editor.
const EngineerNotesPage = () => {
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search.trim(), 300);
  const { data: notes = [], isLoading, isError } = useEngineerNotes(debounced);
  // undefined: closed · null: a new note · a note: changing it.
  const [editing, setEditing] = useState<IEngineerNote | null | undefined>();

  // `?note=` (from the search) opens that note, once the list is here.
  const [linkedId, setLinkedId] = useOpenParam('note');
  useEffect(() => {
    if (!linkedId || isLoading) return;
    const note = notes.find((n) => n.id === linkedId);
    if (note) setEditing(note);
    setLinkedId(null);
  }, [linkedId, isLoading, notes, setLinkedId]);

  const create = useCreateEngineerNote();
  const camera = useRef<HTMLInputElement>(null);
  const [shrinking, setShrinking] = useState(false);

  // The photo is shrunk (quick on mobile data) and saved as its own note.
  const savePhoto = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setShrinking(true);
    const photo = await resizeImage(file, PHOTO_MAX_SIDE);
    setShrinking(false);
    create.mutate({ photos: [photo] });
  };

  const pinned = notes.filter((n) => n.pinned);
  const others = notes.filter((n) => !n.pinned);
  const newButton = (
    <Button
      size='md'
      leftSection={<IconPlus size={20} aria-hidden />}
      onClick={() => setEditing(null)}
    >
      Shënim i ri
    </Button>
  );
  const actions = (
    <Box className='flex gap-2 [&>*]:flex-1 sm:[&>*]:flex-none'>
      <input
        ref={camera}
        type='file'
        accept='image/*'
        capture='environment'
        hidden
        onChange={(e) => void savePhoto(e.currentTarget)}
      />
      <Button
        size='md'
        variant='light'
        leftSection={<IconCamera size={20} aria-hidden />}
        loading={shrinking || create.isPending}
        onClick={() => camera.current?.click()}
      >
        Foto
      </Button>
      {newButton}
    </Box>
  );

  return (
    <>
      <DpPageHeader
        title='Shënime'
        description='Fletorja juaj: çka duhet mbajtur mend. Vetëm ju i shihni.'
        action={actions}
        className='mb-6'
      />
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder='Kërko në shënime…'
        label='Kërko në shënime'
        size='lg'
        className='mb-5'
      />
      <LoadState
        loading={isLoading}
        error={
          isError ? 'Shënimet nuk u ngarkuan. Provoni përsëri pas pak.' : null
        }
        empty={
          notes.length === 0 &&
          (debounced ? (
            'Asnjë shënim nuk përputhet me kërkimin.'
          ) : (
            <EmptyState
              icon={IconNotebook}
              title='Ende nuk keni shënime'
              action={newButton}
            >
              Shkruani këtu çka duhet mbajtur mend: materiale, numra telefoni,
              masa nga terreni. Me «Foto» një foto ruhet menjëherë si shënim.
            </EmptyState>
          ))
        }
        rows={4}
      >
        <Box className='flex flex-col gap-6'>
          {pinned.length > 0 && (
            <Box>
              <SectionLabel>Të fiksuara</SectionLabel>
              <NoteList notes={pinned} onOpen={setEditing} />
            </Box>
          )}
          {others.length > 0 && (
            <Box>
              {pinned.length > 0 && <SectionLabel>Të tjerat</SectionLabel>}
              <NoteList notes={others} onOpen={setEditing} />
            </Box>
          )}
        </Box>
      </LoadState>

      <NoteFormModal
        opened={editing !== undefined}
        onClose={() => setEditing(undefined)}
        note={editing ?? null}
      />
    </>
  );
};

export default EngineerNotesPage;
