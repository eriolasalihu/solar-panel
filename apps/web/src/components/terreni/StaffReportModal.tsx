import { Box, Button, FileButton, Select, Text, Textarea } from '@mantine/core';
import { IconCamera, IconCloudDownload } from '@tabler/icons-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  useCreateStaffFieldReport,
  useFieldProjectDetail,
} from '@/api/queries';
import {
  Callout,
  FormModal,
  PhotoDrafts,
  UploadProgress,
} from '@/components/common';
import { DraftSaveStatus } from '@/components/field';
import {
  ENGINEER_BUTTON,
  FIELD_MAX_PHOTOS,
  FIELD_PHASE_OPTIONS,
  PHOTO_MAX_SIDE,
  fieldWorkDoneSentence,
} from '@/config';
import {
  fieldDraftKey,
  useFieldReportDraft,
  useFieldTemplate,
  useIsMobile,
  useProjectPhotoUpload,
} from '@/hooks';
import {
  FieldPhaseStatus,
  ReportFieldType,
  type FieldPhaseKey,
  type FieldProjectSummary,
} from '@/interfaces';
import { formatSavedAt, resizeImage, toApiDate } from '@/utils';
import ReportFieldInput from './ReportFieldInput';
import ZonePicker from './ZonePicker';

type StaffReportModalProps = {
  opened: boolean;
  onClose: () => void;
  /** The projects to pick from (the field overview). */
  projects: Pick<FieldProjectSummary, 'projectId' | 'title'>[];
  /** Opened from a project / a phase: picked already. */
  projectId?: number | null;
  phase?: FieldPhaseKey | null;
};

const shrink = (files: File[]) =>
  Promise.all(files.map((f) => resizeImage(f, PHOTO_MAX_SIDE)));

/**
 * Rroni reporting himself, with the same daily report as the team:
 * project, phase, block and rows, the phase's own fields (the progress
 * field fills "Çka u krye sot"), photos, problems, needs and tomorrow's
 * plan. His own report is approved by him.
 *
 * The text is a draft like the team's (useFieldReportDraft, per project
 * + phase + today): kept in this browser and on the server as he types,
 * so closing the form or the laptop loses nothing. Photos stay in memory.
 */
const StaffReportModal = ({
  opened,
  onClose,
  projects,
  projectId: initialProject = null,
  phase: initialPhase = null,
}: StaffReportModalProps) => {
  const isMobile = useIsMobile();
  const [projectId, setProjectId] = useState<number | null>(initialProject);
  const [phase, setPhase] = useState<FieldPhaseKey | null>(initialPhase);
  const [fieldFiles, setFieldFiles] = useState<Record<string, File[]>>({});
  const photos = useProjectPhotoUpload(FIELD_MAX_PHOTOS);
  const problemPhotos = useProjectPhotoUpload(FIELD_MAX_PHOTOS);
  const create = useCreateStaffFieldReport();

  const { data: detail } = useFieldProjectDetail(opened ? projectId : null);
  const templates = useFieldTemplate();
  const template = phase ? templates.phase(phase) : undefined;
  const phaseDetail = detail?.phases.find((p) => p.phase === phase);
  const progressKey = template?.progress.fieldKey ?? null;
  const unit = template?.progress.unit ?? null;

  const today = toApiDate(new Date());
  const draft = useFieldReportDraft(
    opened && projectId !== null && phase !== null
      ? fieldDraftKey(projectId, phase, today)
      : null,
    { projectId },
  );
  const { text } = draft;
  const { zone, values, problems, needs, planTomorrow } = text;
  // "Çka u krye sot" fills itself from the progress number until typed in.
  const qty = progressKey ? values[progressKey] : undefined;
  const autoWorkDone =
    typeof qty === 'number' && qty > 0 && unit
      ? fieldWorkDoneSentence(qty, unit, phaseDetail?.total)
      : '';
  const workDone = text.workDoneTouched ? text.workDone : autoWorkDone;

  // Opening again starts on the project/phase it was opened for; the text
  // comes back from that draft, the photos start clean.
  const { clear: clearPhotos } = photos;
  const { clear: clearProblemPhotos } = problemPhotos;
  useEffect(() => {
    if (!opened) return;
    setProjectId(initialProject);
    setPhase(initialPhase);
    setFieldFiles({});
    clearPhotos();
    clearProblemPhotos();
  }, [opened, initialProject, initialPhase, clearPhotos, clearProblemPhotos]);

  const phaseOptions = FIELD_PHASE_OPTIONS.map((o) => {
    const status = detail?.phases.find((p) => p.phase === o.value)?.status;
    return {
      ...o,
      label:
        status === FieldPhaseStatus.IN_PROGRESS
          ? `${o.label} · në punë`
          : o.label,
    };
  });

  const ready =
    projectId !== null &&
    phase !== null &&
    workDone.trim() !== '' &&
    !photos.preparing &&
    !problemPhotos.preparing;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || projectId === null || phase === null) return;
    const takenAt = new Date().toISOString();
    const keyed = await Promise.all(
      Object.entries(fieldFiles).map(async ([fieldKey, files]) => {
        const field = template?.reportFields.find((f) => f.key === fieldKey);
        const isFile = field?.type === ReportFieldType.FILE;
        return {
          fieldKey,
          isFile,
          files: isFile ? files : await shrink(files),
        };
      }),
    );
    create.mutate(
      {
        projectId,
        phase,
        date: toApiDate(new Date()),
        zone,
        workDone: workDone.trim(),
        values,
        problems: problems.trim() || undefined,
        needs: needs.trim() || undefined,
        planTomorrow: planTomorrow.trim() || undefined,
        photos: [
          ...photos.files.map((file) => ({ file, takenAt })),
          ...keyed
            .filter((k) => !k.isFile)
            .flatMap((k) =>
              k.files.map((file) => ({ file, fieldKey: k.fieldKey, takenAt })),
            ),
        ],
        problemPhotos: problemPhotos.files.map((file) => ({ file, takenAt })),
        files: keyed
          .filter((k) => k.isFile)
          .flatMap((k) =>
            k.files.map((file) => ({ file, fieldKey: k.fieldKey })),
          ),
      },
      {
        onSuccess: () => {
          void draft.clear();
          onClose();
        },
      },
    );
  };

  const blocks = detail?.plan?.layout.blocks ?? [];
  const fields = (template?.reportFields ?? []).filter(
    (f) => f.type !== ReportFieldType.ZONE,
  );

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Raport ditor'
      size='lg'
      onSubmit={(e) => void submit(e)}
      submitLabel='Ruaj raportin'
      submitColor={ENGINEER_BUTTON.ink.color}
      loading={create.isPending}
      disabled={!ready}
      summary={
        create.progress !== null && <UploadProgress percent={create.progress} />
      }
    >
      <Select
        label='Projekti'
        placeholder='Zgjidh projektin'
        data={projects.map((p) => ({
          value: String(p.projectId),
          label: p.title,
        }))}
        value={projectId === null ? null : String(projectId)}
        onChange={(v) => setProjectId(v ? Number(v) : null)}
        comboboxProps={{ withinPortal: true }}
        searchable={!isMobile}
        required
      />
      <Select
        label='Faza'
        placeholder='Zgjidh fazën'
        data={phaseOptions}
        value={phase}
        onChange={(v) => {
          setPhase(v as FieldPhaseKey | null);
          setFieldFiles({});
        }}
        required
      />

      {!draft.ready ? (
        <Text className='text-sm text-secondary'>
          Zgjidh projektin dhe fazën, pastaj shkruaj raportin.
        </Text>
      ) : (
        <>
          {draft.restoredAt && (
            <Callout tone='info' icon={IconCloudDownload} role='status'>
              U rikthye drafti i ruajtur më {formatSavedAt(draft.restoredAt)}.
            </Callout>
          )}
          <ZonePicker
            blocks={blocks}
            value={zone}
            onChange={(next) => draft.update({ zone: next })}
          />

          {fields.map((field) => (
            <ReportFieldInput
              key={field.key}
              field={field}
              value={values[field.key]}
              onChange={(v) => draft.setValue(field.key, v)}
              total={field.key === progressKey ? phaseDetail?.total : null}
              files={fieldFiles[field.key] ?? []}
              onFiles={(files) =>
                setFieldFiles((prev) => ({ ...prev, [field.key]: files }))
              }
            />
          ))}

          <Textarea
            label='Çka u krye sot'
            required
            autosize
            minRows={2}
            placeholder='p.sh. 86 shtylla të ngulura (nga 640)'
            value={workDone}
            onChange={(e) => {
              const value = e.currentTarget.value;
              draft.update({
                workDone: value,
                workDoneTouched: value.trim() !== '',
              });
            }}
          />

          <Box>
            <Text className='mb-1 text-base font-medium text-default'>
              Foto
            </Text>
            <PhotoDrafts
              photos={photos.photos}
              onRemove={photos.remove}
              trailing={
                !photos.full && (
                  <FileButton
                    multiple
                    accept='image/*'
                    onChange={(f) => void photos.add(f)}
                  >
                    {(props) => (
                      <Button
                        {...props}
                        variant='default'
                        className='aspect-square h-auto w-full'
                        aria-label='Shto foto'
                      >
                        <IconCamera size={28} aria-hidden />
                      </Button>
                    )}
                  </FileButton>
                )
              }
            />
          </Box>

          <Textarea
            label='Probleme'
            autosize
            minRows={2}
            placeholder='p.sh. 2 shtylla me gur në rreshtin 12'
            value={problems}
            onChange={(e) => draft.update({ problems: e.currentTarget.value })}
          />
          {problems.trim() !== '' && (
            <PhotoDrafts
              photos={problemPhotos.photos}
              onRemove={problemPhotos.remove}
              trailing={
                !problemPhotos.full && (
                  <FileButton
                    multiple
                    accept='image/*'
                    onChange={(f) => void problemPhotos.add(f)}
                  >
                    {(props) => (
                      <Button
                        {...props}
                        variant='default'
                        className='aspect-square h-auto w-full'
                        aria-label='Shto foto të problemit'
                      >
                        <IconCamera size={28} aria-hidden />
                      </Button>
                    )}
                  </FileButton>
                )
              }
            />
          )}
          <Textarea
            label='Çka nevojitet'
            autosize
            minRows={1}
            placeholder='p.sh. Makinë shpimi nesër'
            value={needs}
            onChange={(e) => draft.update({ needs: e.currentTarget.value })}
          />
          <Textarea
            label='Plani për nesër'
            autosize
            minRows={1}
            placeholder='p.sh. Rreshtat 15–20'
            value={planTomorrow}
            onChange={(e) =>
              draft.update({ planTomorrow: e.currentTarget.value })
            }
          />
          <DraftSaveStatus
            compact
            server={draft.server}
            serverAt={draft.serverAt}
            savedAt={text.savedAt}
          />
        </>
      )}
    </FormModal>
  );
};

export default StaffReportModal;
