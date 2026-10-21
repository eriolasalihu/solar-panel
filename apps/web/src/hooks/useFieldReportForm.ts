import { subDays } from 'date-fns';
import { useState } from 'react';
import {
  useMyFieldProcess,
  useMyFieldProjects,
  useMyFieldReports,
  useSubmitMyFieldReport,
  useUpdateMyFieldReport,
} from '@/api/queries';
import {
  FIELD_MAX_PHOTOS,
  FIELD_TEXT,
  PHOTO_MAX_SIDE,
  STOCK_UNIT_LABELS,
  fieldWorkDoneSentence,
} from '@/config';
import {
  FieldPhaseKey,
  ReportFieldType,
  type FieldLayoutBlock,
  type FieldPhaseTemplate,
  type FieldReport,
  type FieldReportSubmission,
  type FieldValue,
  type ReportField,
  type StockUnit,
} from '@/interfaces';
import {
  getApiErrorMessage,
  panelsForRows,
  postsTotal,
  resizeImage,
  toApiDate,
  type DraftFileKind,
} from '@/utils';
import {
  fieldDraftKey,
  lastDraftPhase,
  useFieldReportDraft,
  type FieldDraftText,
} from './useFieldReportDraft';
import { useGeoFix } from './useGeoFix';

/** Which day the report is for: today, or yesterday when it was forgotten. */
export type FieldReportDay = 'today' | 'yesterday';

/** The plan's total for a phase's progress field, from the layout. */
const layoutTotal = (phase: FieldPhaseKey, blocks: FieldLayoutBlock[]) => {
  const total =
    phase === FieldPhaseKey.PILES
      ? postsTotal(blocks)
      : phase === FieldPhaseKey.STRUCTURE
        ? blocks.reduce((sum, b) => sum + b.rows, 0)
        : phase === FieldPhaseKey.PANELS
          ? blocks.reduce(
              (sum, b) => sum + panelsForRows(b.rows, b.panelsPerRow ?? 0),
              0,
            )
          : 0;
  return total > 0 ? total : null;
};

/** A returned report, as a draft to fix. */
const draftFrom = (report: FieldReport): Partial<FieldDraftText> => ({
  zone: report.zone,
  values: report.values,
  workDone: report.workDone,
  workDoneTouched: true,
  problems: report.problems ?? '',
  needs: report.needs ?? '',
  planTomorrow: report.planTomorrow ?? '',
  needLines: report.needLines.map(({ product, quantity }) => ({
    productId: product.id,
    name: product.name,
    unit: STOCK_UNIT_LABELS[product.unit as StockUnit] ?? product.unit,
    quantity,
  })),
});

const isEmpty = (value: FieldValue | undefined) =>
  value === undefined ||
  value === '' ||
  (Array.isArray(value) && value.length === 0);

/** Fields that are answered with photos / files rather than a value. */
const FILE_FIELDS = new Set([ReportFieldType.PHOTO, ReportFieldType.FILE]);

/** What blocks "Dërgo": section id → the sentence to show there. */
type FormErrors = Record<string, string>;

/**
 * The field worker's daily report, generated from the process template:
 * which phase (only those in progress), the draft (saved on the phone as
 * it is typed), the phase's own fields, photos with time and place, and
 * sending it (or resending a returned one). A failed send keeps the draft.
 */
export function useFieldReportForm(projectId: number, reportId: number | null) {
  const projects = useMyFieldProjects();
  const process = useMyFieldProcess();
  const myReports = useMyFieldReports(projectId);
  const submit = useSubmitMyFieldReport();
  const resend = useUpdateMyFieldReport();
  const geoFix = useGeoFix();

  const project = projects.data?.find((p) => p.projectId === projectId) ?? null;
  const editing = reportId
    ? (myReports.data?.find((r) => r.id === reportId) ?? null)
    : null;

  const [day, setDay] = useState<FieldReportDay>('today');
  const today = toApiDate(new Date());
  const date =
    editing?.date ??
    (day === 'today' ? today : toApiDate(subDays(new Date(), 1)));

  // Only the phases in progress can be reported (else the current one);
  // never phase 0 (office work) and never a finished phase.
  const reportable = (
    project?.phasesInProgress.length
      ? project.phasesInProgress
      : project?.currentPhase
        ? [project.currentPhase]
        : []
  ).filter((p) => p !== FieldPhaseKey.OFFICE);
  const phases: FieldPhaseKey[] = editing ? [editing.phase] : reportable;
  const [picked, setPicked] = useState<FieldPhaseKey | null>(null);
  const remembered = lastDraftPhase(projectId, date) as FieldPhaseKey | null;
  const phase: FieldPhaseKey | null =
    editing?.phase ??
    (picked && phases.includes(picked) ? picked : null) ??
    (phases.length === 1 ? (phases[0] ?? null) : null) ??
    (remembered && phases.includes(remembered) ? remembered : null);

  const template: FieldPhaseTemplate | null =
    process.data?.phases.find((p) => p.key === phase) ?? null;
  const waitingForReport = reportId !== null && !editing;
  const key =
    phase && !waitingForReport
      ? fieldDraftKey(projectId, phase, date, reportId)
      : null;
  const draft = useFieldReportDraft(key, {
    seed: editing ? () => draftFrom(editing) : undefined,
    projectId,
    reportId,
  });
  const { text } = draft;

  const progressField =
    template?.reportFields.find((f) => f.key === template.progress.fieldKey) ??
    null;
  // The plan's total ("nga 576"): the server's, else from the layout.
  const total =
    phase && project
      ? (project.phases?.find((p) => p.phase === phase)?.total ??
        layoutTotal(phase, project.layoutBlocks))
      : null;

  // "Çka u krye sot" fills itself from the progress number until typed in.
  const qty = progressField ? text.values[progressField.key] : undefined;
  const autoWorkDone =
    typeof qty === 'number' && qty > 0 && template?.progress.unit
      ? fieldWorkDoneSentence(qty, template.progress.unit, total)
      : '';
  const workDone = text.workDoneTouched ? text.workDone : autoWorkDone;

  /** The fields drawn below the zone (the zone picker answers ZONE ones). */
  // The progress number first (and biggest): it is required (0 allowed).
  const fields: ReportField[] = (template?.reportFields ?? [])
    .filter((f) => f.type !== ReportFieldType.ZONE)
    .map((f) =>
      f.key === template?.progress.fieldKey ? { ...f, required: true } : f,
    )
    .sort(
      (a, b) =>
        Number(b.key === template?.progress.fieldKey) -
        Number(a.key === template?.progress.fieldKey),
    );
  const zoneRequired = (template?.reportFields ?? []).some(
    (f) => f.type === ReportFieldType.ZONE && f.required,
  );

  // ---- Photos and files ----
  const [preparing, setPreparing] = useState(0);
  const countOf = (kind: DraftFileKind) =>
    draft.files.filter((f) => f.kind === kind).length;
  const photosFull = (kind: 'PHOTO' | 'PROBLEM_PHOTO') =>
    countOf(kind) + preparing >= FIELD_MAX_PHOTOS;

  const addPhotos = async (
    kind: 'PHOTO' | 'PROBLEM_PHOTO',
    fieldKey: string | null,
    files: File[],
  ) => {
    const room = Math.max(0, FIELD_MAX_PHOTOS - countOf(kind) - preparing);
    const chosen = files.slice(0, room);
    if (!chosen.length) return;
    setPreparing((n) => n + chosen.length);
    try {
      const [fix, resized] = await Promise.all([
        geoFix(),
        Promise.all(chosen.map((f) => resizeImage(f, PHOTO_MAX_SIDE))),
      ]);
      draft.addFiles(
        resized.map((file, i) => ({
          kind,
          fieldKey,
          file,
          takenAt: new Date(
            chosen[i]?.lastModified || Date.now(),
          ).toISOString(),
          lat: fix?.lat ?? null,
          lng: fix?.lng ?? null,
        })),
      );
    } finally {
      setPreparing((n) => n - chosen.length);
    }
  };

  const addDocuments = (fieldKey: string, files: File[]) =>
    draft.addFiles(
      files.map((file) => ({
        kind: 'FILE' as const,
        fieldKey,
        file,
        takenAt: null,
        lat: null,
        lng: null,
      })),
    );

  // ---- Checking and sending ----
  const [errors, setErrors] = useState<FormErrors>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [sent, setSent] = useState<FieldReport | null>(null);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!phase) next['phase'] = 'Zgjidh fazën.';
    if (zoneRequired && !text.zone?.block) {
      next['zone'] = 'Zgjidh bllokun dhe rreshtat.';
    }
    const missing = fields.filter((f) =>
      !f.required
        ? false
        : FILE_FIELDS.has(f.type)
          ? draft.files.every((file) => file.fieldKey !== f.key)
          : isEmpty(text.values[f.key]),
    );
    if (missing.length) {
      next['fields'] = `Plotëso: ${missing.map((f) => f.label).join(', ')}.`;
    }
    if (!workDone.trim()) next['work'] = 'Shkruaj shkurt çka u krye sot.';
    return next;
  };

  const sending = submit.isPending || resend.isPending;
  const progress = submit.progress ?? resend.progress;

  const send = () => {
    if (sending || !phase || !template) {
      setErrors(phase ? {} : { phase: 'Zgjidh fazën.' });
      return phase ? undefined : 'phase';
    }
    const found = validate();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return first;

    setFailed(null);
    if (!navigator.onLine) {
      setFailed(FIELD_TEXT.sendFailed);
      return 'send';
    }

    const values: Record<string, FieldValue> = {};
    Object.entries(text.values).forEach(([k, v]) => {
      if (!isEmpty(v)) values[k] = v;
    });
    (template.reportFields ?? [])
      .filter((f) => f.type === ReportFieldType.ZONE && text.zone)
      .forEach((f) => {
        if (text.zone) values[f.key] = text.zone;
      });

    const filesOf = (kind: DraftFileKind) =>
      draft.files
        .filter((f) => f.kind === kind)
        .map(({ file, fieldKey, takenAt, lat, lng }) => ({
          file,
          fieldKey,
          takenAt,
          lat,
          lng,
        }));
    const voice = draft.voice;
    const report: FieldReportSubmission = {
      projectId,
      phase,
      date,
      zone: text.zone,
      workDone: workDone.trim(),
      values,
      problems: text.problems.trim() || undefined,
      needs: text.needs.trim() || undefined,
      needLines: text.needLines.map(({ productId, quantity }) => ({
        productId,
        quantity,
      })),
      planTomorrow: text.planTomorrow.trim() || undefined,
      photos: filesOf('PHOTO'),
      problemPhotos: filesOf('PROBLEM_PHOTO'),
      files: filesOf('FILE').map(({ file, fieldKey }) => ({ file, fieldKey })),
      voice: voice?.file ?? null,
      voiceSeconds: voice?.seconds,
    };

    const handlers = {
      onSuccess: (saved: FieldReport) => {
        void draft.clear();
        setSent(saved);
        window.scrollTo({ top: 0 });
      },
      onError: (error: Error) => {
        // A refusal from the server says why; a lost signal doesn't.
        const status = (error as { response?: { status?: number } }).response
          ?.status;
        setFailed(
          status && status < 500
            ? `${FIELD_TEXT.sendFailed}. ${getApiErrorMessage(error)}`
            : FIELD_TEXT.sendFailed,
        );
      },
    };
    if (editing) resend.mutate({ ...report, id: editing.id }, handlers);
    else submit.mutate(report, handlers);
    return undefined;
  };

  const setWorkDone = (value: string) =>
    draft.update({ workDone: value, workDoneTouched: value.trim() !== '' });

  return {
    loading: projects.isLoading || process.isLoading || myReports.isLoading,
    loadError: projects.error ?? process.error ?? myReports.error ?? null,
    project,
    editing,
    /** A returned report link that isn't (or no longer) the worker's. */
    editMissing: reportId !== null && myReports.isSuccess && !editing,
    day,
    setDay,
    date,
    phases,
    phase,
    pickPhase: setPicked,
    template,
    draft,
    total,
    progressField,
    fields,
    workDone,
    setWorkDone,
    preparing: preparing > 0,
    photosFull,
    addPhotos,
    addDocuments,
    errors,
    failed,
    send,
    sending,
    progress,
    sent,
    /** The sent report as it is now (its status changes live). */
    sentNow: sent
      ? (myReports.data?.find((r) => r.id === sent.id) ?? sent)
      : null,
  };
}
