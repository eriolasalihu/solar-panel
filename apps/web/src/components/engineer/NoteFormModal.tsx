import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Select,
  Switch,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { IconMicrophone, IconTrash } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  useAddEngineerNotePhotos,
  useCreateEngineerNote,
  useDeleteEngineerNote,
  useDeleteEngineerNotePhoto,
  useEngineerProjects,
  useUpdateEngineerNote,
} from '@/api/queries';
import {
  ConfirmModal,
  FormModal,
  PhotoDrafts,
  ReportPhotos,
} from '@/components/common';
import { ENGINEER_TEXT } from '@/config';
import { useProjectPhotoUpload } from '@/hooks';
import type { IEngineerNote } from '@/interfaces';
import { noteSchema, type NoteFormValues } from '@/schema';
import { NotePhotoButtons } from '@/components/engineer';

/** As many as the server takes for one note. */
const MAX_PHOTOS = 10;
const EMPTY_MESSAGE = 'Shkruani shënimin ose shtoni një foto';

type NoteFormModalProps = {
  opened: boolean;
  onClose: () => void;
  /** The note to change; null writes a new one. */
  note: IEngineerNote | null;
};

const valuesOf = (note: IEngineerNote | null): NoteFormValues => ({
  title: note?.title ?? '',
  body: note?.body ?? '',
  projectId: note?.project ? String(note.project.id) : '',
  pinned: note?.pinned ?? false,
});

/**
 * Writing or changing a note: the text first (the keyboard's microphone
 * types too), photos (camera or gallery), then an optional title, a
 * project and "keep on top". A note needs text or a photo. An existing
 * note's photos can be removed, and the note deleted, from here.
 */
const NoteFormModal = ({ opened, onClose, note }: NoteFormModalProps) => {
  const create = useCreateEngineerNote();
  const update = useUpdateEngineerNote();
  const remove = useDeleteEngineerNote();
  const addPhotos = useAddEngineerNotePhotos();
  const removePhoto = useDeleteEngineerNotePhoto();
  const { data: projects = [] } = useEngineerProjects();
  const drafts = useProjectPhotoUpload(MAX_PHOTOS);
  const [confirming, setConfirming] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState<{
    id: number;
    n: number;
  } | null>(null);
  // The note's saved photos; follows a removal right away.
  const [saved, setSaved] = useState(note?.photos ?? []);
  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<NoteFormValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: valuesOf(note),
  });

  const { clear } = drafts;
  useEffect(() => {
    if (!opened) return;
    reset(valuesOf(note));
    setSaved(note?.photos ?? []);
    clear();
  }, [opened, note, reset, clear]);

  const room = MAX_PHOTOS - saved.length - drafts.photos.length;
  const busy = create.isPending || update.isPending || addPhotos.isPending;

  const save = async (v: NoteFormValues) => {
    const body = v.body.trim();
    if (!body && saved.length + drafts.photos.length === 0) {
      setError('body', { message: EMPTY_MESSAGE });
      return;
    }
    const payload = {
      title: v.title.trim() || null,
      body,
      projectId: v.projectId ? Number(v.projectId) : null,
      pinned: v.pinned,
    };
    try {
      if (note) {
        await update.mutateAsync({ id: note.id, ...payload });
        if (drafts.files.length > 0) {
          await addPhotos.mutateAsync({ id: note.id, photos: drafts.files });
        }
      } else {
        await create.mutateAsync({ ...payload, photos: drafts.files });
      }
      onClose();
    } catch {
      // The error is already shown; the form stays open to try again.
    }
  };

  return (
    <>
      <FormModal
        opened={opened && !confirming}
        onClose={onClose}
        title={note ? 'Shënimi' : 'Shënim i ri'}
        size='lg'
        onSubmit={(e) => void handleSubmit(save)(e)}
        submitLabel='Ruaje'
        loading={busy}
        disabled={drafts.preparing}
      >
        <div>
          <Textarea
            size='md'
            label='Shënimi'
            placeholder='p.sh. Te Hala në Prishtinë duhen edhe 2 kanalina 40 mm.'
            autosize
            minRows={6}
            maxRows={16}
            data-autofocus
            {...register('body')}
            error={errors.body?.message}
          />
          <Text className='mt-2 flex items-start gap-2 text-sm text-secondary'>
            <IconMicrophone size={18} className='mt-0.5 shrink-0' aria-hidden />
            {ENGINEER_TEXT.noteHint}
          </Text>
        </div>
        <div className='flex flex-col gap-3'>
          <Text className='text-sm font-medium text-default'>Fotot</Text>
          {saved.length > 0 && (
            <div className='flex flex-col gap-2'>
              <ReportPhotos photos={saved} />
              <div className='flex flex-wrap gap-2'>
                {saved.map((photo, i) => (
                  <Button
                    key={photo.id}
                    size='xs'
                    variant='subtle'
                    color='danger'
                    leftSection={<IconTrash size={14} aria-hidden />}
                    onClick={() => setRemovingPhoto({ id: photo.id, n: i + 1 })}
                  >
                    Hiq foton {i + 1}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {drafts.photos.length > 0 && (
            <PhotoDrafts photos={drafts.photos} onRemove={drafts.remove} />
          )}
          <NotePhotoButtons
            onFiles={(files) => void drafts.add(files.slice(0, room))}
            disabled={room <= 0 || drafts.preparing}
          />
          {room <= 0 && (
            <Text className='text-xs text-secondary'>
              Një shënim mund të ketë deri në {MAX_PHOTOS} foto.
            </Text>
          )}
        </div>
        <TextInput
          size='md'
          label='Titulli (nuk është i detyrueshëm)'
          placeholder='p.sh. Materiali për javën'
          {...register('title')}
          error={errors.title?.message}
        />
        <Controller
          control={control}
          name='projectId'
          render={({ field }) => (
            <Select
              size='md'
              label='Për cilin projekt? (nuk është i detyrueshëm)'
              placeholder='Shënim i përgjithshëm'
              searchable
              clearable
              data={projects.map((p) => ({
                value: String(p.id),
                label: p.name,
              }))}
              value={field.value || null}
              onChange={(v) => field.onChange(v ?? '')}
            />
          )}
        />
        <Controller
          control={control}
          name='pinned'
          render={({ field }) => (
            <Switch
              size='md'
              label='Mbaje lart në listë'
              checked={field.value}
              onChange={(e) => field.onChange(e.currentTarget.checked)}
            />
          )}
        />
        {note && (
          <Button
            variant='subtle'
            color='danger'
            className='self-start'
            leftSection={<IconTrash size={18} aria-hidden />}
            onClick={() => setConfirming(true)}
          >
            Fshije shënimin
          </Button>
        )}
      </FormModal>

      <ConfirmModal
        opened={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          note &&
          remove.mutate(note.id, {
            onSuccess: () => {
              setConfirming(false);
              onClose();
            },
          })
        }
        title='Të fshihet shënimi?'
        message='Shënimi fshihet bashkë me fotot. Mund ta rikthesh nga Koshi brenda 30 ditëve.'
        submitLabel='Po, fshije'
        loading={remove.isPending}
      />
      <ConfirmModal
        opened={removingPhoto !== null}
        onClose={() => setRemovingPhoto(null)}
        onConfirm={() =>
          note &&
          removingPhoto &&
          removePhoto.mutate(
            { id: note.id, photoId: removingPhoto.id },
            {
              onSuccess: (fresh) => setSaved(fresh.photos),
              onSettled: () => setRemovingPhoto(null),
            },
          )
        }
        title='Të hiqet fotoja?'
        message={`Fotoja ${removingPhoto?.n ?? ''} hiqet nga shënimi. Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        submitLabel='Po, hiqe'
        loading={removePhoto.isPending}
      />
    </>
  );
};

export default NoteFormModal;
