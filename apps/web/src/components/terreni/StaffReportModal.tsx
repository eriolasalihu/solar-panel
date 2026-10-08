import { Box, Button, FileButton, Select, Text, Textarea } from '@mantine/core';
import { IconCamera } from '@tabler/icons-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  useCreateStaffFieldReport,
  useFieldProjectDetail,
} from '@/api/queries';
import { FormModal, PhotoDrafts, UploadProgress } from '@/components/common';
import {
  ENGINEER_BUTTON,
  FIELD_MAX_PHOTOS,
  FIELD_PHASE_OPTIONS,
  PHOTO_MAX_SIDE,
  fieldWorkDoneSentence,
} from '@/config';
import { useFieldTemplate, useIsMobile, useProjectPhotoUpload } from '@/hooks';
import {
  FieldPhaseStatus,
  ReportFieldType,
  type FieldPhaseKey,
  type FieldProjectSummary,
  type FieldValue,
  type FieldZone,
} from '@/interfaces';
import { resizeImage, toApiDate } from '@/utils';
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
  const [zone, setZone] = useState<FieldZone | null>(null);
  const [values, setValues] = useState<Record<string, FieldValue>>({});
  const [fieldFiles, setFieldFiles] = useState<Record<string, File[]>>({});
  const [workDone, setWorkDone] = useState('');
  const [workEdited, setWorkEdited] = useState(false);
  const [problems, setProblems] = useState('');
  const [needs, setNeeds] = useState('');
  const [planTomorrow, setPlanTomorrow] = useState('');
  const photos = useProjectPhotoUpload(FIELD_MAX_PHOTOS);
  const problemPhotos = useProjectPhotoUpload(FIELD_MAX_PHOTOS);
  const create = useCreateStaffFieldReport();

  const { data: detail } = useFieldProjectDetail(opened ? projectId : null);
  const templates = useFieldTemplate();
  const template = phase ? templates.phase(phase) : undefined;
  const phaseDetail = detail?.phases.find((p) => p.phase === phase);
  const progressKey = template?.progress.fieldKey ?? null;
  const unit = template?.progress.unit ?? null;

  // Opening again starts clean, on the project/phase it was opened for.
  const { clear: clearPhotos } = photos;
  const { clear: clearProblemPhotos } = problemPhotos;
  useEffect(() => {
    if (!opened) return;
    setProjectId(initialProject);
    setPhase(initialPhase);
    setZone(null);
    setValues({});
    setFieldFiles({});
    setWorkDone('');
    setWorkEdited(false);
    setProblems('');
    setNeeds('');
    setPlanTomorrow('');
    clearPhotos();
    clearProblemPhotos();
  }, [opened, initialProject, initialPhase, clearPhotos, clearProblemPhotos]);

  const setValue = (key: string, value: FieldValue | undefined) => {
    setValues((prev) => {
      const next = { ...prev };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return next;
    });
    if (key === progressKey && unit && !workEdited) {
      setWorkDone(
        typeof value === 'number' && value > 0
          ? fieldWorkDoneSentence(value, unit, phaseDetail?.total)
          : '',
      );
    }
  };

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
      { onSuccess: onClose },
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
        onChange={(v) => {
          setProjectId(v ? Number(v) : null);
          setZone(null);
        }}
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
          setValues({});
          setFieldFiles({});
          if (!workEdited) setWorkDone('');
        }}
        required
      />
      {projectId !== null && (
        <ZonePicker blocks={blocks} value={zone} onChange={setZone} />
      )}

      {phase !== null &&
        fields.map((field) => (
          <ReportFieldInput
            key={field.key}
            field={field}
            value={values[field.key]}
            onChange={(v) => setValue(field.key, v)}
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
          setWorkDone(e.currentTarget.value);
          setWorkEdited(true);
        }}
      />

      <Box>
        <Text className='mb-1 text-base font-medium text-default'>Foto</Text>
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
        onChange={(e) => setProblems(e.currentTarget.value)}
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
        onChange={(e) => setNeeds(e.currentTarget.value)}
      />
      <Textarea
        label='Plani për nesër'
        autosize
        minRows={1}
        placeholder='p.sh. Rreshtat 15–20'
        value={planTomorrow}
        onChange={(e) => setPlanTomorrow(e.currentTarget.value)}
      />
    </FormModal>
  );
};

export default StaffReportModal;
